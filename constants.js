// constants.js - Application Constants

export const GAME_CONFIG = {
    TOTAL_TICKETS: 150,
    TOTAL_ROUNDS: 15,
    PLINKO_PARTICIPANTS: 12,
    HAT_PARTICIPANTS: 3,
    ANIMATION_DURATION: 3000,
    PLINKO_DROP_INTERVAL: 2000,
    HAT_REVEAL_INTERVAL: 2500,
    SHUFFLE_DURATION: 4000
};

export const UI_CONFIG = {
    PHASE_BOX_WIDTH: 300,
    HYPE_BOX_WIDTH: 450,
    MAX_HEIGHT: '90vh',
    ANIMATION_FRAME_RATE: 100
};

export const THREE_JS_CONFIG = {
    CAMERA: {
        FOV: 75,
        NEAR: 0.1,
        FAR: 1000,
        POSITION: { x: 0, y: 5, z: 10 }
    },
    LIGHTING: {
        AMBIENT: { color: 0x404040, intensity: 0.6 },
        DIRECTIONAL: { color: 0xffffff, intensity: 1, position: { x: 10, y: 10, z: 5 } }
    },
    COLORS: {
        GOLD: 0xFFD700,
        DARK_GOLD: 0xCCAA00,
        GREEN: 0x7FFF00,
        DARK_GREEN: 0x55AA00,
        RED: 0xFF0000,
        DARK_RED: 0xAA0000,
        BACKGROUND: 0x000011
    }
};

export const ASSET_PATHS = {
    FONT: 'https://threejs.org/examples/fonts/helvetiker_bold.typeface.json',
    HAT_MODEL: './assets/top_hat.glb'
};

export const ERROR_MESSAGES = {
    FONT_LOAD_FAILED: '字体加载失败，跳过动画',
    TEMPLATE_LOAD_FAILED: '模板加载失败',
    MODULE_LOAD_FAILED: '模块加载失败',
    SCENE_NOT_AVAILABLE: '场景不可用',
    MODEL_LOAD_FAILED: '3D 模型加载失败'
};
