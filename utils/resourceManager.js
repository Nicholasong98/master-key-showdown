// utils/resourceManager.js - Resource Management Utilities

export class ResourceManager {
    constructor() {
        this.resources = new Map();
        this.animationFrames = new Set();
        this.intervals = new Set();
        this.eventListeners = new Map();
    }

    // Three.js 资源管理
    addThreeJSResource(name, resource) {
        this.resources.set(name, resource);
    }

    disposeThreeJSResource(name) {
        const resource = this.resources.get(name);
        if (resource) {
            if (resource.geometry) resource.geometry.dispose();
            if (resource.material) {
                if (Array.isArray(resource.material)) {
                    resource.material.forEach(mat => mat.dispose());
                } else {
                    resource.material.dispose();
                }
            }
            if (resource.texture) resource.texture.dispose();
            this.resources.delete(name);
        }
    }

    disposeAllThreeJSResources() {
        for (const [name, resource] of this.resources) {
            this.disposeThreeJSResource(name);
        }
    }

    // 动画帧管理
    addAnimationFrame(callback) {
        const id = requestAnimationFrame(callback);
        this.animationFrames.add(id);
        return id;
    }

    cancelAnimationFrame(id) {
        if (this.animationFrames.has(id)) {
            cancelAnimationFrame(id);
            this.animationFrames.delete(id);
        }
    }

    cancelAllAnimationFrames() {
        for (const id of this.animationFrames) {
            cancelAnimationFrame(id);
        }
        this.animationFrames.clear();
    }

    // 定时器管理
    addInterval(callback, delay) {
        const id = setInterval(callback, delay);
        this.intervals.add(id);
        return id;
    }

    clearInterval(id) {
        if (this.intervals.has(id)) {
            clearInterval(id);
            this.intervals.delete(id);
        }
    }

    clearAllIntervals() {
        for (const id of this.intervals) {
            clearInterval(id);
        }
        this.intervals.clear();
    }

    // 事件监听器管理
    addEventListener(element, event, handler, options = {}) {
        const key = `${element.id || 'anonymous'}_${event}`;
        element.addEventListener(event, handler, options);
        this.eventListeners.set(key, { element, event, handler, options });
    }

    removeEventListener(element, event, handler) {
        const key = `${element.id || 'anonymous'}_${event}`;
        element.removeEventListener(event, handler);
        this.eventListeners.delete(key);
    }

    removeAllEventListeners() {
        for (const [key, { element, event, handler }] of this.eventListeners) {
            element.removeEventListener(event, handler);
        }
        this.eventListeners.clear();
    }

    // 清理所有资源
    dispose() {
        this.disposeAllThreeJSResources();
        this.cancelAllAnimationFrames();
        this.clearAllIntervals();
        this.removeAllEventListeners();
    }
}

// 错误处理工具
export class ErrorHandler {
    static handle(error, context = '') {
        console.error(`[${context}] 错误:`, error);
        
        // 显示用户友好的错误信息
        const errorContainer = document.getElementById('error-container') || this.createErrorContainer();
        errorContainer.innerHTML = `
            <div class="error-message">
                <h3>出现错误</h3>
                <p>${this.getUserFriendlyMessage(error)}</p>
                <button onclick="this.parentElement.style.display='none'">关闭</button>
            </div>
        `;
        errorContainer.style.display = 'block';
    }

    static createErrorContainer() {
        const container = document.createElement('div');
        container.id = 'error-container';
        container.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            z-index: 1000;
            background: rgba(255, 0, 0, 0.9);
            color: white;
            padding: 15px;
            border-radius: 5px;
            display: none;
        `;
        document.body.appendChild(container);
        return container;
    }

    static getUserFriendlyMessage(error) {
        if (error.message.includes('Failed to fetch')) {
            return '网络连接失败，请检查网络连接';
        }
        if (error.message.includes('GLTF')) {
            return '3D 模型加载失败，请刷新页面重试';
        }
        if (error.message.includes('Font')) {
            return '字体加载失败，但不影响游戏进行';
        }
        return '发生未知错误，请刷新页面重试';
    }
}

// 状态管理工具
export class StateManager {
    constructor() {
        this.state = {};
        this.listeners = new Map();
    }

    setState(key, value) {
        const oldValue = this.state[key];
        this.state[key] = value;
        
        // 通知监听器
        if (this.listeners.has(key)) {
            this.listeners.get(key).forEach(callback => {
                try {
                    callback(value, oldValue);
                } catch (error) {
                    ErrorHandler.handle(error, `StateManager.${key}`);
                }
            });
        }
    }

    getState(key) {
        return this.state[key];
    }

    subscribe(key, callback) {
        if (!this.listeners.has(key)) {
            this.listeners.set(key, new Set());
        }
        this.listeners.get(key).add(callback);
        
        // 返回取消订阅函数
        return () => {
            this.listeners.get(key)?.delete(callback);
        };
    }

    reset() {
        this.state = {};
        this.listeners.clear();
    }
}
