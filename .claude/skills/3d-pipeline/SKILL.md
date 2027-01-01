---
name: 3d-pipeline
description: Build and render 3D scenes, models and animations with headless Blender (bpy) and free Poly Haven assets. Use for 3D renders, 3D worlds, product mockups, and requests naming Blender, Poly Haven, Hunyuan3D, UniRig or MapAnything.
---

# 3D pipeline

## What runs in a cloud session (CPU only, no GPU)

### Blender
Blender MCP drives a desktop Blender; here, write bpy scripts directly.

    python3 -m venv /tmp/bv && /tmp/bv/bin/pip install -q bpy

Render with Cycles on CPU (`scene.render.engine='CYCLES'`), 32-64 samples,
and check the output image before sending it.

### Poly Haven (CC0 HDRIs, textures, models)
- List: `https://api.polyhaven.com/assets?type=hdris` (also `textures`, `models`)
- Files of one asset: `https://api.polyhaven.com/files/<id>`, then download the
  URL from the JSON (host `dl.polyhaven.org`)
- Send a generic User-Agent, no personal details.

Needs `api.polyhaven.com` and `dl.polyhaven.org` allowed in the environment.

## Needs an NVIDIA GPU (not available in cloud sessions)

| Tool | Does | Source |
|---|---|---|
| Hunyuan3D | image to 3D model | github.com/Tencent-Hunyuan/Hunyuan3D-2.1 |
| UniRig | automatic skeleton and skinning | github.com/VAST-AI-Research/UniRig |
| MapAnything | photos to 3D reconstruction | github.com/facebookresearch/map-anything |
| Blender MCP | control of a desktop Blender | github.com/ahujasid/blender-mcp |

For these, ask to connect the user's computer (if it has a suitable GPU).
Check each repository's README for current requirements and license first.
