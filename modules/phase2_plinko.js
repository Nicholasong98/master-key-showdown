// modules/phase2_plinko.js - Logic for Phase 2, Part 1 (Plinko)

import * as THREE from 'three'; 
import { GAME_CONFIG, THREE_JS_CONFIG, ERROR_MESSAGES } from '../constants.js';

let globalState = {}; 
let plinkoTokens = []; // Tickets for the Plinko round (first 12 finalists)
let plinkoRunning = false;
let prizeSlots = []; // References to the 3D prize slots
let occupiedSlots = new Set(); // To track which prize index is taken
let plinkoResults = []; // Stores { finalistId: '123456', prize: 'Prize A: Watch' }
let activeTokens = []; // Track active tokens for cleanup
let animationFrames = new Set(); // Track animation frames for cleanup

// --- SETUP AND UI ---

export function startPhase(state) {
    globalState = state || {};
    
    try {
        if (!globalState.scene) {
            throw new Error(ERROR_MESSAGES.SCENE_NOT_AVAILABLE);
        }
        
        // Clean up previous state
        cleanupPlinkoState();
        
        // 1. Clean up the scene from Phase 1 elements
        if (globalState.initThreeJS) {
            console.log('Calling initThreeJS for Plinko phase');
            globalState.initThreeJS(); 
        }
        
        if (globalState.clearEliminationAnimation) {
            globalState.clearEliminationAnimation();
        }
        
        // Verify scene is available after initialization
        if (!globalState.scene) {
            throw new Error('Scene not available after Three.js initialization');
        }
        console.log('Scene available for Plinko:', globalState.scene);

        // Reset state for Plinko phase
        occupiedSlots.clear();
        plinkoResults = [];
        activeTokens = [];
        plinkoRunning = false;
        
        // 2. Select the first 12 finalists for the Plinko round
        plinkoTokens = globalState.finalists?.slice(0, GAME_CONFIG.PLINKO_PARTICIPANTS).sort(() => Math.random() - 0.5) || [];
        console.log('Plinko tokens:', plinkoTokens);

        // 3. Setup the 3D board
        console.log('Building Plinko board...');
        buildPlinkoBoard();
        console.log('Plinko board built successfully');
        
        // 4. Setup UI and listeners
        console.log('Setting up event listeners...');
        setupEventListeners();
        console.log('Updating UI...');
        updateUI();
        
    } catch (error) {
        if (globalState.ErrorHandler) {
            globalState.ErrorHandler.handle(error, 'phase2_plinko.startPhase');
        } else {
            console.error('Plinko phase initialization error:', error);
        }
    }
}

function cleanupPlinkoState() {
    // Clear all animation frames
    animationFrames.forEach(id => {
        if (globalState.resourceManager) {
            globalState.resourceManager.cancelAnimationFrame(id);
        } else {
            cancelAnimationFrame(id);
        }
    });
    animationFrames.clear();
    
    // Remove all active tokens from scene
    activeTokens.forEach(token => {
        if (globalState.scene && token.parent) {
            globalState.scene.remove(token);
            if (token.geometry) token.geometry.dispose();
            if (token.material) token.material.dispose();
        }
    });
    activeTokens = [];
    
    // Clear prize slots
    prizeSlots = [];
}

function setupEventListeners() {
    const startBtn = document.getElementById('start-plinko');
    console.log('Setting up Start Plinko button:', startBtn);
    if (startBtn) startBtn.addEventListener('click', startPlinko);

    const nextBtn = document.getElementById('next-to-hat');
    if (nextBtn) nextBtn.addEventListener('click', () => {
        if (globalState.startHatShuffle) globalState.startHatShuffle();
    });
}

function updateUI() {
    const poolDiv = document.getElementById('prize-pool');
    const part1Div = document.getElementById('part1');
    const prizes = globalState.prizes?.mid || [];

    console.log('Updating UI - poolDiv:', poolDiv, 'part1Div:', part1Div, 'prizes:', prizes.length);

    if (part1Div) {
        const h2Element = part1Div.querySelector('h2');
        if (h2Element) {
            h2Element.textContent = `Participants: ${plinkoTokens.length} Finalists`;
        } else {
            console.warn('H2 element not found in part1Div');
        }
    } else {
        console.warn('part1Div not found');
    }
    
    if (poolDiv) {
        const availablePrizesHTML = prizes.map((prize, index) => {
            if (occupiedSlots.has(index)) {
                return `<li class="won-prize">${prize} (TAKEN)</li>`;
            } else {
                return `<li>${prize}</li>`;
            }
        }).join('');
        
        poolDiv.innerHTML = `<h3>Available Mid Prizes:</h3><ul>${availablePrizesHTML}</ul>`;

        const resultsHTML = plinkoResults.map(r => 
            `<div class="finalist prize-won">Winner **${r.finalistId}** secured: ${r.prize}</div>`
        ).join('');
        
        if (plinkoResults.length > 0) {
            poolDiv.innerHTML += `<hr><h3>Prize Winners:</h3>${resultsHTML}`;
        }
        console.log('Results updated:', plinkoResults.length);
    } else {
        console.warn('poolDiv not found');
    }
}

function buildPlinkoBoard() {
    if (!globalState.scene) {
        throw new Error(ERROR_MESSAGES.SCENE_NOT_AVAILABLE);
    }
    
    try {
        const scene = globalState.scene;
        
        // Clear all non-light objects from the scene
        const objectsToRemove = scene.children.filter(obj => !obj.isLight);
        objectsToRemove.forEach(obj => {
            scene.remove(obj);
            // Dispose geometry and materials
            if (obj.geometry) obj.geometry.dispose();
            if (obj.material) {
                if (Array.isArray(obj.material)) {
                    obj.material.forEach(mat => mat.dispose());
                } else {
                    obj.material.dispose();
                }
            }
        });
        
        // Adjust camera to view the Plinko board
        if (globalState.camera) {
            globalState.camera.position.set(0, 5, 15);
            globalState.camera.lookAt(0, 0, 0);
            console.log('Camera position set to:', globalState.camera.position);
            console.log('Camera looking at:', globalState.camera.getWorldDirection(new THREE.Vector3()));
        } else {
            console.error('Camera not available in globalState');
        }
        if (globalState.controls) {
            globalState.controls.target.set(0, 0, 0);
            globalState.controls.update();
            console.log('Controls target set to:', globalState.controls.target);
        } else {
            console.error('Controls not available in globalState');
        }

        // 1. Plinko Pegs: 9 rows
        const pegGeometry = new THREE.SphereGeometry(0.1, 8, 8);
        const pegMaterial = new THREE.MeshLambertMaterial({ color: 0xcccccc });
        
        let pegCount = 0;
        for (let row = 0; row < 9; row++) {
            for (let col = 0; col <= row + 1; col++) {
                const peg = new THREE.Mesh(pegGeometry, pegMaterial);
                peg.position.set((col - (row + 1) / 2) * 1.5, 4 - row * 1.5, 0); 
                peg.castShadow = true;
                peg.userData = { type: 'Peg' };
                scene.add(peg);
                pegCount++;
            }
        }
        console.log('Created', pegCount, 'pegs');
        console.log('Peg positions range: Y from', 4 - 8 * 1.5, 'to', 4);

        // 2. Prize Slots at bottom
        prizeSlots = [];
        occupiedSlots.clear();
        const slotCount = globalState.prizes?.mid?.length || 0;
        const slotWidth = 1.2;
        const slotSpacing = 1.3;
        const slotGeometry = new THREE.BoxGeometry(slotWidth, 0.5, 0.2);
        
        if (globalState.prizes?.mid) {
            globalState.prizes.mid.forEach((prize, index) => {
                const slotMaterial = new THREE.MeshLambertMaterial({ color: 0x00ff00 });
                const slot = new THREE.Mesh(slotGeometry, slotMaterial);
                slot.position.set((index - (slotCount - 1) / 2) * slotSpacing, -10, 0);
                slot.userData = { type: 'PrizeSlot', prizeName: prize, prizeIndex: index, wonBy: null };
                scene.add(slot);
                prizeSlots.push(slot);
            });
            console.log('Created', prizeSlots.length, 'prize slots');
            console.log('Slot positions range: Y at', -10, 'X from', -(slotCount - 1) / 2 * slotSpacing, 'to', (slotCount - 1) / 2 * slotSpacing);
        } else {
            console.warn('No prizes available for slots');
        }

        // 3. Floor
        const floorGeometry = new THREE.PlaneGeometry(30, 2);
        const floorMaterial = new THREE.MeshLambertMaterial({ color: 0x333333 });
        const floor = new THREE.Mesh(floorGeometry, floorMaterial);
        floor.rotation.x = -Math.PI / 2;
        floor.position.y = -10.5;
        floor.receiveShadow = true;
        scene.add(floor);
        console.log('Floor added to scene');
        
        // Add a test cube to ensure rendering works
        const testGeometry = new THREE.BoxGeometry(1, 1, 1);
        const testMaterial = new THREE.MeshBasicMaterial({ color: 0xff0000 });
        const testCube = new THREE.Mesh(testGeometry, testMaterial);
        testCube.position.set(0, 0, 0);
        testCube.userData = { type: 'TestCube' };
        scene.add(testCube);
        console.log('Test cube added at origin');
        
        // Add a simple sphere for testing
        const sphereGeometry = new THREE.SphereGeometry(0.5, 16, 16);
        const sphereMaterial = new THREE.MeshBasicMaterial({ color: 0x00ff00 });
        const testSphere = new THREE.Mesh(sphereGeometry, sphereMaterial);
        testSphere.position.set(2, 0, 0);
        testSphere.userData = { type: 'TestSphere' };
        scene.add(testSphere);
        console.log('Test sphere added at (2, 0, 0)');
        
        console.log('Plinko board built successfully. Scene children count:', scene.children.length);
        console.log('Prize slots created:', prizeSlots.length);
        console.log('Scene object types:', scene.children.map(child => child.userData.type || child.constructor.name));
        
        // Force renderer to update
        if (globalState.renderer && globalState.camera) {
            globalState.renderer.render(globalState.scene, globalState.camera);
            console.log('Forced renderer update');
        }
        
        // Check if canvas is visible
        const canvas = globalState.renderer?.domElement;
        if (canvas) {
            console.log('Canvas dimensions:', canvas.width, 'x', canvas.height);
            console.log('Canvas style:', canvas.style.cssText);
            console.log('Canvas visible:', canvas.offsetWidth > 0 && canvas.offsetHeight > 0);
            console.log('Canvas parent:', canvas.parentElement);
            console.log('Canvas in DOM:', document.contains(canvas));
        } else {
            console.error('Canvas not found');
        }
        
        // Check renderer state
        if (globalState.renderer) {
            console.log('Renderer info:', {
                domElement: !!globalState.renderer.domElement,
                shadowMap: globalState.renderer.shadowMap.enabled,
                antialias: globalState.renderer.antialias,
                alpha: globalState.renderer.alpha
            });
        }
        
    } catch (error) {
        if (globalState.ErrorHandler) {
            globalState.ErrorHandler.handle(error, 'phase2_plinko.buildPlinkoBoard');
        } else {
            console.error('Plinko board build error:', error);
        }
    }
}

// --- ANIMATION LOGIC ---

function startPlinko() {
    console.log('Starting Plinko, globalState:', globalState);
    console.log('plinkoRunning:', plinkoRunning, 'scene available:', !!globalState.scene);
    
    if (plinkoRunning || !globalState.scene) {
        console.warn('Cannot start Plinko - already running or scene not available');
        return;
    }
    
    plinkoRunning = true;
    
    const startPlinkoBtn = document.getElementById('start-plinko');
    if (startPlinkoBtn) {
        startPlinkoBtn.disabled = true;
        console.log('Start button disabled');
    } else {
        console.warn('Start button not found');
    }
    
    console.log('Starting token drop sequence with', plinkoTokens.length, 'tokens');
    dropTokensSequentially();
}

function dropTokensSequentially() {
    let dropIndex = 0;
    console.log('Starting drop sequence with', plinkoTokens.length, 'tokens');
    
    const dropInterval = globalState.resourceManager?.addInterval(() => {
        console.log(`Drop interval tick ${dropIndex + 1}/${plinkoTokens.length}`);
        if (dropIndex < plinkoTokens.length) {
            dropToken(plinkoTokens[dropIndex]);
            dropIndex++;
        } else {
            console.log('All tokens dropped, clearing interval');
            if (globalState.resourceManager) {
                globalState.resourceManager.clearInterval(dropInterval);
            } else {
                clearInterval(dropInterval);
            }
            setTimeout(() => {
                plinkoRunning = false;
                const nextBtn = document.getElementById('next-to-hat');
                if (nextBtn) nextBtn.style.display = 'block';
            }, 5000); 
        }
    }, GAME_CONFIG.PLINKO_DROP_INTERVAL) || setInterval(() => {
        console.log(`Fallback drop interval tick ${dropIndex + 1}/${plinkoTokens.length}`);
        if (dropIndex < plinkoTokens.length) {
            dropToken(plinkoTokens[dropIndex]);
            dropIndex++;
        } else {
            console.log('All tokens dropped, clearing fallback interval');
            clearInterval(dropInterval);
            setTimeout(() => {
                plinkoRunning = false;
                const nextBtn = document.getElementById('next-to-hat');
                if (nextBtn) nextBtn.style.display = 'block';
            }, 5000); 
        }
    }, GAME_CONFIG.PLINKO_DROP_INTERVAL);
    
    console.log('Drop interval set:', dropInterval);
}

function dropToken(finalistId) {
    if (!globalState.scene) {
        console.error('Scene not available for token drop');
        return;
    }
    
    try {
        console.log('Dropping token for finalist:', finalistId);
        const tokenGeometry = new THREE.SphereGeometry(0.2, 16, 16);
        const tokenMaterial = new THREE.MeshLambertMaterial({ color: 0xff0000 });
        const token = new THREE.Mesh(tokenGeometry, tokenMaterial);
        token.position.set((Math.random() - 0.5) * 2, 6, 0); 
        token.userData = { type: 'Token', finalist: finalistId, velocityY: 0.05, velocityX: (Math.random() - 0.5) * 0.01, assigned: false };
        token.castShadow = true;
        globalState.scene.add(token);
        
        // Track for cleanup
        activeTokens.push(token);
        
        console.log('Dropped token at position:', token.position, 'Scene children count:', globalState.scene.children.length);
        animateToken(token);
        
    } catch (error) {
        if (globalState.ErrorHandler) {
            globalState.ErrorHandler.handle(error, 'phase2_plinko.dropToken');
        } else {
            console.error('Token drop error:', error);
        }
    }
}

function animateToken(token) {
    const animateLoop = () => {
        try {
            if (token.userData.assigned || !globalState.scene) {
                console.log('Token assigned or scene unavailable, stopping animation:', token.userData.finalist);
                return;
            }

            // Reduce console spam - only log every 60 frames
            if (Math.random() < 0.016) {
                console.log('Animating token at:', token.position);
            }
            token.position.y -= token.userData.velocityY;
            token.userData.velocityY += 0.001;
            token.position.x += token.userData.velocityX;

            if (token.position.x > 8) token.position.x = 8;
            if (token.position.x < -8) token.position.x = -8;

            const tokenRadius = 0.2;
            const pegRadius = 0.1;
            const collisionDistance = tokenRadius + pegRadius + 0.05;

            // Optimize collision detection by caching pegs
            const pegs = globalState.scene.children.filter(child => child.userData.type === 'Peg');
            for (const peg of pegs) {
                const distance = token.position.distanceTo(peg.position);
                if (distance < collisionDistance) {
                    const collisionVector = new THREE.Vector3().subVectors(token.position, peg.position).normalize();
                    token.position.add(collisionVector.multiplyScalar(collisionDistance - distance));
                    token.userData.velocityY *= -0.5;
                    const horizontalDeflection = collisionVector.x * 0.2 + (Math.random() - 0.5) * 0.02;
                    token.userData.velocityX += horizontalDeflection;
                    token.userData.velocityX *= 0.8;
                    break;
                }
            }
            
            if (token.position.y < -9.5) {
                console.log('Token reached bottom, finding target slot for:', token.userData.finalist);
                const targetSlot = prizeSlots.reduce((closest, slot) => {
                    const distanceX = Math.abs(token.position.x - slot.position.x);
                    if (distanceX < closest.distanceX) {
                        closest.distanceX = distanceX;
                        closest.slot = slot;
                    }
                    return closest;
                }, { distanceX: Infinity, slot: null }).slot;

                if (targetSlot) {
                    if (!occupiedSlots.has(targetSlot.userData.prizeIndex)) {
                        console.log('Token assigned to slot:', targetSlot.userData.prizeName);
                        token.userData.assigned = true;
                        occupiedSlots.add(targetSlot.userData.prizeIndex);
                        token.position.x = targetSlot.position.x;
                        token.position.y = targetSlot.position.y + 0.5;
                        targetSlot.material.color.set(0x00aa00);
                        targetSlot.userData.wonBy = token.userData.finalist;
                        plinkoResults.push({ finalistId: token.userData.finalist, prize: targetSlot.userData.prizeName });
                        updateUI();
                    } else {
                        console.log('Slot already occupied, bouncing token');
                        token.position.y = -9;
                        token.userData.velocityY = -0.05;
                        token.position.x += (Math.random() - 0.5) * 2;
                    }
                } else {
                    console.warn('No target slot found for token');
                }
            }
            
            if (!token.userData.assigned) {
                const frameId = requestAnimationFrame(animateLoop);
                animationFrames.add(frameId);
            } else {
                console.log('Token assigned, stopping animation for:', token.userData.finalist);
                // Remove from active tokens
                const tokenIndex = activeTokens.indexOf(token);
                if (tokenIndex > -1) {
                    activeTokens.splice(tokenIndex, 1);
                }
            }
            
        } catch (error) {
            if (globalState.ErrorHandler) {
                globalState.ErrorHandler.handle(error, 'phase2_plinko.animateToken');
            } else {
                console.error('Token animation error:', error);
            }
        }
    };
    console.log('Starting animation loop for token:', token.userData.finalist);
    animateLoop();
}