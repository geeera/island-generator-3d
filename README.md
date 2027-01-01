# Island generator

Type a name and get an island: mountains, a forest, a village and a lighthouse. The same name always makes the same island, so a link is enough to share it.

Pet project.

## How it works

- **From a name to numbers.** The name is hashed into a seed, and every random choice comes from that seed.
- **Terrain.** Layered gradient noise. Bending its coordinates gives bays and capes, and a second kind of noise makes ridges.
- **People and trees.** The lighthouse stands on the flat coast farthest from the middle. The village grows where there is the most flat land, and trees avoid houses, cliffs and beaches.
- **Water.** A shader reads the heights of the seabed, so the colour follows the depth and foam runs along the real shore.
- **Time of day.** One function returns the colours and the light for any hour. At night the windows light up and the lighthouse turns.

No 3D files or textures are loaded: everything is built in code. Trees and houses are instanced, so there is one draw call per kind of part.

The world in `src/world` does not depend on Three.js and is covered by tests: the sea always surrounds the island, and nothing is built under water.

## Run

Needs a browser with WebGL 2.

```sh
npm install
npm run dev
npm test
```

## Stack

Three.js, GLSL, TypeScript, Vite, Vitest
