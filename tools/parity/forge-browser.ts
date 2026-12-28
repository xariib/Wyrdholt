import { forgeParityVectors } from "./forge-vector";
(window as unknown as { __forgeParity: unknown }).__forgeParity = forgeParityVectors();
