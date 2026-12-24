"""그림 의뢰문과 돌려 쓰는 양식."""
from __future__ import annotations

STYLES = (
    "Playful high-end 3D render, soft clay and glossy plastic, bright studio light",
    "Editorial photo-illustration with real materials, crisp studio light, high contrast",
    "Bold isometric illustration, crisp shapes with thick dark outlines",
)
GROUNDS = ("deep navy", "lemon yellow", "saturated violet", "tomato red", "emerald green", "sky blue", "warm orange", "hot pink")

IMAGE_PROMPT = """Create one square 1:1 image. {style}. {scene}
Plain, even {ground} background; two or three strong colours in total.
Composition: one main subject, very large, inside the upper 70 percent of the frame, at most two objects, thick simple silhouettes that stay readable at 96 pixels wide. The bottom 28 percent of the frame is empty plain background.
No text, no letters, no numbers, no logos, no brand marks, no watermark, no user interface copied from a real product, no recognizable real person. No glowing brain, glowing orb, neon circuits, dark office or blue robot face."""


def image_prompt(card_id: int, scene: str, style: str | None = None, ground: str | None = None) -> str:
    """양식과 바탕색은 카드 번호 순서로 돈다. 이웃한 카드가 같은 색으로 이어지지 않게."""
    return IMAGE_PROMPT.format(
        scene=scene.strip(),
        style=style or STYLES[card_id % len(STYLES)],
        ground=ground or GROUNDS[card_id % len(GROUNDS)],
    )
