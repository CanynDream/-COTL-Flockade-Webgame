async function postJson(url, body) {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const value = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(value.error || `Request failed (${response.status})`);
  return value;
}

const CONNECT_TIMEOUT_MS = 20000;

export class P2PSession {
  constructor(options) {
    this.roomId = options.roomId;
    this.token = options.token;
    this.role = options.role;
    this.iceServers = options.iceServers || [];
    this.onRoom = options.onRoom;
    this.onOpen = options.onOpen;
    this.onMessage = options.onMessage;
    this.onClose = options.onClose;
    this.onError = options.onError;
    this.events = null;
    this.peer = null;
    this.channel = null;
    this.offerStarted = false;
    this.pendingCandidates = [];
    this.closed = false;
    this.opened = false;
    this.connectTimer = null;
  }

  async connect() {
    this.connectTimer = setTimeout(
      () => this.fail(new Error("Peer connection timed out")),
      CONNECT_TIMEOUT_MS,
    );
    this.events = new EventSource(
      `/api/p2p/rooms/${this.roomId}/events?token=${encodeURIComponent(this.token)}`,
    );
    this.events.addEventListener("room", (event) => {
      const room = JSON.parse(event.data);
      this.onRoom?.(room);
      if (this.role === "host" && room.connectedCount === 2) {
        this.startHostOffer().catch((error) => this.fail(error));
      }
    });
    this.events.addEventListener("signal", (event) => {
      const signal = JSON.parse(event.data);
      this.acceptSignal(signal.payload).catch((error) => this.fail(error));
    });
    this.events.addEventListener("closed", (event) => {
      this.onRoom?.(JSON.parse(event.data));
      this.close();
    });
    this.events.onerror = () => {
      if (!this.closed) this.onError?.(new Error("Signaling connection interrupted"));
    };
  }

  createPeer() {
    const peer = new RTCPeerConnection({ iceServers: this.iceServers });
    peer.onicecandidate = (event) => {
      if (!event.candidate?.candidate) return;
      this.sendSignal({
        type: "candidate",
        candidate: event.candidate.candidate,
        sdpMid: event.candidate.sdpMid,
        sdpMLineIndex: event.candidate.sdpMLineIndex,
        usernameFragment: event.candidate.usernameFragment,
      });
    };
    peer.onconnectionstatechange = () => {
      if (peer.connectionState === "failed" || peer.connectionState === "closed") {
        this.fail(new Error(`Peer connection ${peer.connectionState}`));
      }
    };
    return peer;
  }

  bindChannel(channel) {
    this.channel = channel;
    channel.onopen = () => {
      if (this.opened) return;
      this.opened = true;
      clearTimeout(this.connectTimer);
      this.connectTimer = null;
      this.onOpen?.();
    };
    channel.onmessage = (event) => {
      try {
        this.onMessage?.(JSON.parse(event.data));
      } catch (error) {
        this.fail(error);
      }
    };
    channel.onclose = () => this.fail(new Error("Peer data channel closed"));
    channel.onerror = () => this.fail(new Error("Peer data channel failed"));
  }

  async startHostOffer() {
    if (this.offerStarted || this.closed) return;
    this.offerStarted = true;
    this.peer = this.createPeer();
    this.bindChannel(
      this.peer.createDataChannel("flockade", {
        ordered: true,
      }),
    );
    const offer = await this.peer.createOffer();
    await this.peer.setLocalDescription(offer);
    await this.sendSignal({
      type: "description",
      description: this.peer.localDescription,
    });
  }

  async acceptSignal(payload) {
    if (payload.type === "candidate") {
      const candidate = {
        candidate: payload.candidate,
        sdpMid: payload.sdpMid,
        sdpMLineIndex: payload.sdpMLineIndex,
        usernameFragment: payload.usernameFragment,
      };
      if (!this.peer?.remoteDescription) {
        this.pendingCandidates.push(candidate);
        return;
      }
      await this.peer.addIceCandidate(candidate);
      return;
    }
    if (payload.type !== "description") return;
    if (this.role === "host" && payload.description?.type === "answer") {
      if (!this.peer || this.peer.signalingState !== "have-local-offer") return;
      await this.peer.setRemoteDescription(payload.description);
      for (const candidate of this.pendingCandidates.splice(0)) {
        await this.peer.addIceCandidate(candidate);
      }
      return;
    }
    if (
      this.role !== "guest" ||
      payload.description?.type !== "offer"
    ) {
      return;
    }
    this.peer ??= this.createPeer();
    this.peer.ondatachannel = (event) => this.bindChannel(event.channel);
    await this.peer.setRemoteDescription(payload.description);
    for (const candidate of this.pendingCandidates.splice(0)) {
      await this.peer.addIceCandidate(candidate);
    }
    const answer = await this.peer.createAnswer();
    await this.peer.setLocalDescription(answer);
    await this.sendSignal({
      type: "description",
      description: this.peer.localDescription,
    });
  }

  async sendSignal(payload) {
    if (this.closed) return;
    try {
      await postJson(`/api/p2p/rooms/${this.roomId}/signal`, {
        token: this.token,
        payload,
      });
    } catch (error) {
      this.fail(error);
    }
  }

  send(message) {
    if (this.channel?.readyState !== "open") return false;
    this.channel.send(JSON.stringify(message));
    return true;
  }

  fail(error) {
    if (this.closed) return;
    this.onError?.(error);
    this.close();
  }

  close() {
    if (this.closed) return;
    this.closed = true;
    clearTimeout(this.connectTimer);
    this.connectTimer = null;
    this.events?.close();
    this.events = null;
    this.channel?.close();
    this.channel = null;
    this.peer?.close();
    this.peer = null;
    this.onClose?.();
  }
}
