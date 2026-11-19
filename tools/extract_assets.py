from __future__ import annotations

import io
import re
from pathlib import Path

import UnityPy
from PIL import Image, ImageChops


ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / "Cult Of The Lamb_Data"
BUNDLES = DATA / "StreamingAssets" / "aa" / "StandaloneWindows64"
OUT = ROOT / "Flockade-webgame" / "public" / "assets"

BLESSING_COLORS = {
    "FlockadeBlessingJust": "#ef873b",
    "FlockadeBlessingFallen": "#45b3df",
    "FlockadeBlessingRisen": "#45b3df",
    "FlockadeBlessingPrize": "#f0bf06",
    "FlockadeBlessingCursed": "#c05254",
    "FlockadeBlessingScout": "#71cfbd",
    "FlockadeBlessingMercenary": "#46b3df",
    "FlockadeBlessingMarked": "#db8f8b",
    "FlockadeBlessingTrickster": "#ab43db",
    "FlockadeBlessingLone": "#df8f8b",
    "FlockadeBlessingWandering": "#d9a14e",
    "FlockadeBlessingGuardian": "#d49d76",
    "FlockadeBlessingCursed+": "#c05254",
    "FlockadeBlessingFalse": "#889a72",
    "FlockadeBlessingGolden": "#edbe1c",
    "FlockadeBlessingTrickster+": "#ab43db",
}


def safe_name(name: str) -> str:
    return re.sub(r"[^A-Za-z0-9_.+\- ]+", "_", name).strip()


def save_texture(texture, destination: Path) -> None:
    image = texture.image.convert("RGBA")
    destination.parent.mkdir(parents=True, exist_ok=True)
    image.save(destination, optimize=True)


def save_blessing_display_texture(image, name: str) -> None:
    if name.startswith(("FlockadeBlessingBackground", "FlockadeBlessingOutline")):
        return
    bounds = image.getchannel("A").getbbox()
    if not bounds:
        return
    destination = OUT / "ui" / "blessings" / "display" / f"{safe_name(name)}.png"
    destination.parent.mkdir(parents=True, exist_ok=True)
    cropped = image.crop(bounds)
    color = BLESSING_COLORS.get(name)
    if color:
        tint = Image.new("RGB", cropped.size, color)
        tinted = ImageChops.multiply(cropped.convert("RGB"), tint).convert("RGBA")
        tinted.putalpha(cropped.getchannel("A"))
        cropped = tinted
    cropped.save(destination, optimize=True)


def export_flockade_textures() -> None:
    bundle = BUNDLES / "flocktexture_assets_all.bundle"
    environment = UnityPy.load(str(bundle))
    for obj in environment.objects:
        if obj.type.name != "Texture2D":
            continue
        texture = obj.read()
        name = getattr(texture, "m_Name", "")
        if not name:
            continue
        if name.startswith("FlockadeBlessing"):
            folder = OUT / "ui" / "blessings"
            save_blessing_display_texture(texture.image.convert("RGBA"), name)
        elif name.startswith(("FlockadeTile", "FlockadePedestal", "FlockadeHalf", "FlockadeCircle", "FlockadeSquare")):
            folder = OUT / "ui" / "tiles"
        elif name.startswith(("FlockadeIcon", "FlockadeProud", "FlockadePoint", "FlockadeClaw", "FlockadeEndGame")):
            folder = OUT / "ui" / "marks"
        elif name.startswith("FlockadeDoodle"):
            folder = OUT / "ui" / "doodles"
        elif name.startswith(("FlockadeFoggy", "FlockadeInformation", "FlockadePouch")):
            folder = OUT / "ui" / "panels"
        elif name.startswith("FlockadeRulesReminder") or name.startswith("FlockadeTutorial"):
            folder = OUT / "ui" / "tutorial"
        else:
            folder = OUT / "pieces"
        save_texture(texture, folder / f"{safe_name(name)}.png")


def export_environment_textures() -> None:
    bundle = BUNDLES / "dlc_flockade_assets_all.bundle"
    environment = UnityPy.load(str(bundle))
    for obj in environment.objects:
        if obj.type.name != "Texture2D":
            continue
        texture = obj.read()
        name = getattr(texture, "m_Name", "")
        if not name:
            continue
        if name.startswith(("gaming-table", "lambTown_Room_Flockade")):
            save_texture(texture, OUT / "environment" / f"{safe_name(name)}.png")


def export_avatar_source() -> None:
    bundle = BUNDLES / "8255217b7ddb25794dc92dc804ee9f40.bundle"
    environment = UnityPy.load(str(bundle))
    atlas_text = ""
    atlas_image = None
    for obj in environment.objects:
        if obj.type.name == "TextAsset":
            asset = obj.read()
            if getattr(asset, "m_Name", "") == "GhostLamb.atlas":
                atlas_text = asset.m_Script
                (OUT / "avatars" / "GhostLamb.atlas").write_text(
                    atlas_text,
                    encoding="utf-8",
                )
            elif getattr(asset, "m_Name", "") == "GhostLamb.skel":
                (OUT / "avatars" / "GhostLamb.skel").write_bytes(
                    asset.m_Script.encode("utf-8", "surrogateescape"),
                )
        elif obj.type.name == "Texture2D":
            texture = obj.read()
            if getattr(texture, "m_Name", "") == "GhostLamb":
                atlas_image = texture.image.convert("RGBA")
    if not atlas_text or atlas_image is None:
        raise RuntimeError("GhostLamb atlas could not be extracted")

    atlas_image.save(OUT / "avatars" / "GhostLamb-atlas.png", optimize=True)
    atlas_image.save(OUT / "avatars" / "GhostLamb.png", optimize=True)


def export_fonts() -> None:
    bundle = BUNDLES / "2779df1e76611618c434194938caf37d.bundle"
    environment = UnityPy.load(str(bundle))
    destination = OUT / "fonts"
    destination.mkdir(parents=True, exist_ok=True)
    for obj in environment.objects:
        if obj.type.name != "Font":
            continue
        font = obj.read()
        name = getattr(font, "m_Name", "")
        if name not in {"6092-Reg", "6096-Bold", "FiraSans-Regular"}:
            continue
        suffix = ".ttf" if name == "FiraSans-Regular" else ".otf"
        (destination / f"{name}{suffix}").write_bytes(bytes(font.m_FontData))


def export_player_indicators() -> None:
    bundle = BUNDLES / "18ea63788e02ba13c11efede084882b9.bundle"
    environment = UnityPy.load(str(bundle))
    for obj in environment.objects:
        if obj.type.name != "Sprite":
            continue
        sprite = obj.read()
        name = getattr(sprite, "m_Name", "")
        if name in {"Coop_Indicator_Lamb", "Coop_Indicator_Goat"}:
            image = sprite.image.convert("RGBA")
            image.save(OUT / "avatars" / f"{name}.png", optimize=True)


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    export_flockade_textures()
    export_environment_textures()
    export_avatar_source()
    export_fonts()
    export_player_indicators()
    print(f"Extracted Flockade assets into {OUT}")


if __name__ == "__main__":
    main()
