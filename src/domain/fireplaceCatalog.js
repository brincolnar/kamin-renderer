import hangingModel from "../../fireplaces/glbs/hanging-fireplace.glb?url";
import quiteTallModel from "../../fireplaces/glbs/quite-tall-fireplace.glb?url";
import simpleSquareModel from "../../fireplaces/glbs/simple-square-fireplace.glb?url";
import squareModel from "../../fireplaces/glbs/square-fireplace.glb?url";
import stoveModel from "../../fireplaces/glbs/stove-fireplace.glb?url";
import tallModel from "../../fireplaces/glbs/tall-fireplace.glb?url";
import twoSidedModel from "../../fireplaces/glbs/twosided-fireplace.glb?url";
import wallInsertModel from "../../fireplaces/glbs/wallinsert-fireplace.glb?url";

const DEFAULT_PITCH = 108;
const DEFAULT_SCALE = 1.72;

export const fireplaceCatalog = [
  {
    id: "wall-insert",
    name: { en: "Wall Insert Fireplace", sl: "Vgradni stenski kamin" },
    modelUrl: wallInsertModel,
    accent: "#c65f3d",
    orientation: { x: -90, y: 0, z: 0 },
    defaultTransform: {
      x: 0,
      y: 0.08,
      rotationX: DEFAULT_PITCH,
      rotationY: 0,
      rotationZ: 0,
      scale: DEFAULT_SCALE,
    },
  },
  {
    id: "simple-square",
    name: { en: "Simple Square Fireplace", sl: "Preprost kvadratni kamin" },
    modelUrl: simpleSquareModel,
    accent: "#d09a4d",
    orientation: { x: -90, y: 0, z: 0 },
    defaultTransform: {
      x: 0,
      y: 0.06,
      rotationX: DEFAULT_PITCH,
      rotationY: 0,
      rotationZ: 0,
      scale: DEFAULT_SCALE,
    },
  },
  {
    id: "square",
    name: { en: "Square Fireplace", sl: "Kvadratni kamin" },
    modelUrl: squareModel,
    accent: "#899e7d",
    orientation: { x: 0, y: 0, z: 0 },
    defaultTransform: {
      x: 0,
      y: 0.06,
      rotationX: DEFAULT_PITCH,
      rotationY: 0,
      rotationZ: 0,
      scale: DEFAULT_SCALE,
    },
  },
  {
    id: "stove",
    name: { en: "Stove Fireplace", sl: "Kaminska peč" },
    modelUrl: stoveModel,
    accent: "#b94e4e",
    orientation: { x: -90, y: 0, z: 0 },
    defaultTransform: {
      x: 0,
      y: -0.02,
      rotationX: DEFAULT_PITCH,
      rotationY: 0,
      rotationZ: 0,
      scale: DEFAULT_SCALE,
    },
  },
  {
    id: "tall",
    name: { en: "Tall Fireplace", sl: "Visok kamin" },
    modelUrl: tallModel,
    accent: "#8c7cc2",
    orientation: { x: -90, y: 0, z: 0 },
    defaultTransform: {
      x: 0,
      y: 0.02,
      rotationX: DEFAULT_PITCH,
      rotationY: 0,
      rotationZ: 0,
      scale: DEFAULT_SCALE,
    },
  },
  {
    id: "quite-tall",
    name: { en: "Tall Slim Fireplace", sl: "Visok ozek kamin" },
    modelUrl: quiteTallModel,
    accent: "#4f8c84",
    orientation: { x: -90, y: 0, z: 0 },
    defaultTransform: {
      x: 0,
      y: 0.02,
      rotationX: DEFAULT_PITCH,
      rotationY: 0,
      rotationZ: 0,
      scale: DEFAULT_SCALE,
    },
  },
  {
    id: "two-sided",
    name: { en: "Two-Sided Fireplace", sl: "Dvostranski kamin" },
    modelUrl: twoSidedModel,
    accent: "#c8876b",
    orientation: { x: -90, y: 0, z: 0 },
    defaultTransform: {
      x: 0,
      y: 0.04,
      rotationX: DEFAULT_PITCH,
      rotationY: 0,
      rotationZ: 0,
      scale: DEFAULT_SCALE,
    },
  },
  {
    id: "hanging",
    name: { en: "Hanging Fireplace", sl: "Viseči kamin" },
    modelUrl: hangingModel,
    accent: "#627ea0",
    orientation: { x: -90, y: 0, z: 0 },
    defaultTransform: {
      x: 0,
      y: 0.08,
      rotationX: DEFAULT_PITCH,
      rotationY: 0,
      rotationZ: 0,
      scale: DEFAULT_SCALE,
    },
  },
];

export const productFireplaces = fireplaceCatalog;
