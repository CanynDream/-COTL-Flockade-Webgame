from __future__ import annotations

import io
import re
from pathlib import Path

import UnityPy
from PIL import Image


ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / "Cult Of The Lamb_Data"
BUNDLES = DATA / "StreamingAssets" / "aa" / "StandaloneWindows64"
OUT = ROOT / "Flockade-webgame" / "public" / "assets"


def safe_name(name: str) -> str:
    return re.sub(r"[^A-Za-z0-9_.+\- ]+", "_", name).strip()


def save_texture(texture, destination: Path) -> None:
    image = texture.image.convert("RGBA")
    destination.parent.mkdir(parents=True, exist_ok=True)
    image.save(destination, optimize=True)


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


def parse_atlas(text: str) -> dict[str, dict[str, object]]:
    regions: dict[str, dict[str, object]] = {}
    current: dict[str, object] | None = None
    for line in text.splitlines():
        stripped = line.strip()
        if not stripped:
            continue
        if ":" not in stripped:
            current = {}
            regions[stripped] = current
            continue
        if current is None:
            continue
        key, value = stripped.split(":", 1)
        value = value.strip()
        if key in {"rotate", "index"}:
            current[key] = value.lower() == "true" if key == "rotate" else int(value)
        elif key in {"xy", "size", "orig", "offset"}:
            current[key] = tuple(int(part.strip()) for part in value.split(","))
        else:
            current[key] = value
    return regions


def crop_region(image: Image.Image, region: dict[str, object]) -> Image.Image:
    x, y_top = region["xy"]
    width, height = region["size"]
    # Spine's atlas coordinates are measured from the top-left of exported PNGs.
    crop = image.crop((x, y_top, x + width, y_top + height))
    if region.get("rotate"):
        crop = crop.rotate(90, expand=True)
    return crop


def export_avatar_layers() -> None:
    bundle = BUNDLES / "8255217b7ddb25794dc92dc804ee9f40.bundle"
    environment = UnityPy.load(str(bundle))
    atlas_text = ""
    atlas_image = None
    for obj in environment.objects:
        if obj.type.name == "TextAsset":
            asset = obj.read()
            if getattr(asset, "m_Name", "") == "GhostLamb.atlas":
                atlas_text = asset.m_Script
        elif obj.type.name == "Texture2D":
            texture = obj.read()
            if getattr(texture, "m_Name", "") == "GhostLamb":
                atlas_image = texture.image.convert("RGBA")
    if not atlas_text or atlas_image is None:
        raise RuntimeError("GhostLamb atlas could not be extracted")

    regions = parse_atlas(atlas_text)
    atlas_image.save(OUT / "avatars" / "GhostLamb-atlas.png", optimize=True)
    selected = {
        "lamb": ["LambWar/face", "LambWar/face2", "LambWar/hair", "LambWar/horns", "LambWar/Eyes"],
        "goat": ["Goat/face", "Goat/face2", "Goat/hair", "Goat/horns", "Goat/Eyes"],
        "ratau": ["TarotReader/face", "TarotReader/hair 1", "TarotReader/horns1", "TarotReader/eyes"],
        "ananiel": ["LambWar/face", "LambWar/face2", "LambWar/hair", "LambWar/horns", "LambWar/Eyes"],
        "baraqiel": ["Farmer/face", "Farmer/hat", "Farmer/Eyes"],
        "ramiel": ["Blacksmith/mask", "Blacksmith/Head", "Blacksmith/Eyes", "Blacksmith/horns"],
        "chazaqiel": ["Merchant/face", "Merchant/horns", "Merchant/eyes"],
        "armaros": ["Priest/face", "Priest/hat", "Priest/eyes", "Priest/hair"],
    }
    for avatar, region_names in selected.items():
        for region_name in region_names:
            region = regions.get(region_name)
            if not region:
                continue
            crop = crop_region(atlas_image, region)
            filename = safe_name(region_name.replace("/", "-"))
            crop.save(OUT / "avatars" / f"{avatar}--{filename}.png", optimize=True)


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
    export_avatar_layers()
    export_fonts()
    export_player_indicators()
    print(f"Extracted Flockade assets into {OUT}")


if __name__ == "__main__":
    main()
