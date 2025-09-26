// modules/phase2_plinko.js - Logic for Phase 2, Part 1 (Plinko)

import * as THREE from 'three'; 

let globalState = {}; 
let plinkoTokens = []; // Tickets for the Plinko round (first 12 finalists)
let plinkoRunning = false;
let prizeSlots = []; // References to the 3D prize slots
let occupiedSlots = new Set(); // To track which prize index is taken

// The prize names in the order they should appear at the bottom of the board
const PRIZE_NAMES = globalState.prizes ? [...globalState.prizes.mid] : ['Prize 1', 'Prize 2', '...']; 

export function startPhase(state) {
    globalState = state;
    
    // 1. Clean up the scene from Phase 1 elements (like the elimination text)
    globalState.initThreeJS(); 
    globalState.clearEliminationAnimation(); 
    
    // 2. Select the first 12 finalists for the Plinko round
    plinkoTokens = globalState.finalists.slice(0, 12).sort(() => Math.random() - 0.5);
    
    // 3. Setup the 3D board
    buildPlinkoBoard();
    
    // 4. Setup UI and listeners
    setupEventListeners();
    updateUI();
}

// --- SETUP AND UI ---

function setupEventListeners() {
    const startBtn = document.getElementById('start-plinko');
    if (startBtn) startBtn.onclick = startPlinko;
    
    const nextBtn = document.getElementById('next-to-hat');
    if (nextBtn) nextBtn.onclick = globalState.startHatShuffle;
}

function updateUI() {
    const poolDiv = document.getElementById('prize-pool');
    const part1Div = document.getElementById('part1');
    
    if (part1Div) {
        part1Div.querySelector('h2').textContent = `Participants: ${plinkoTokens.length} Finalists`;
    }
    
    if (poolDiv) {
        // Display available prizes
        poolDiv.innerHTML = `<h3>Available Mid Prizes:</h3><ul>${globalState.prizes.mid.map(p => `<li>${p}</li>`).join('')}</ul>`;
    }
}

function buildPlinkoBoard() {
    const scene = globalState.scene;
    
    // Clear all non-light objects from the scene
    const objectsToRemove = scene.children.filter(obj => !obj.isLight);
    objectsToRemove.forEach(obj => scene.remove(obj));
    
    // Adjust camera to view the Plinko board
    globalState.camera.position.set(0, 0, 15);
    globalState.controls.target.set(0, -5, 0);
    globalState.controls.update();

    // 1. Plinko Pegs: 9 rows
    const pegGeometry = new THREE.SphereGeometry(0.1, 8, 8);
    const pegMaterial = new THREE.MeshLambertMaterial({ color: 0xcccccc });
    
    for (let row = 0; row < 9; row++) {
        for (let col = 0; col <= row + 1; col++) {
            const peg = new THREE.Mesh(pegGeometry, pegMaterial);
            // Staggered horizontal spacing, fixed vertical spacing
            peg.position.set((col - (row + 1) / 2) * 1.5, 4 - row * 1.5, 0); 
            peg.castShadow = true;
            peg.userData = { type: 'Peg' };
            scene.add(peg);
        }
    }

    // 2. Prize Slots at bottom: 12 slots (one for each participant/prize)
    prizeSlots = [];
    occupiedSlots.clear();
    const slotCount = globalState.prizes.mid.length;
    const slotWidth = 1.2;
    const slotSpacing = 1.3;
    const slotGeometry = new THREE.BoxGeometry(slotWidth, 0.5, 0.2);
    
    globalState.prizes.mid.forEach((prize, index) => {
        const slotMaterial = new THREE.MeshLambertMaterial({ color: 0x00ff00 }); // Green for open
        const slot = new THREE.Mesh(slotGeometry, slotMaterial);
        
        // Position slots horizontally
        slot.position.set((index - (slotCount - 1) / 2) * slotSpacing, -10, 0);
        
        slot.userData = { 
            type: 'PrizeSlot', 
            prizeName: prize, 
            prizeIndex: index, // Unique identifier for the prize slot
            wonBy: null 
        };
        scene.add(slot);
        prizeSlots.push(slot);
    });

    // 3. Floor (for receiving shadow)
    const floorGeometry = new THREE.PlaneGeometry(30, 2);
    const floorMaterial = new THREE.MeshLambertMaterial({ color: 0x333333 });
    const floor = new THREE.Mesh(floorGeometry, floorMaterial);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -10.5;
    floor.receiveShadow = true;
    scene.add(floor);
}

// --- ANIMATION LOGIC ---

function startPlinko() {
    if (plinkoRunning) return;
    plinkoRunning = true;
    
    const startPlinkoBtn = document.getElementById('start-plinko');
    if (startPlinkoBtn) startPlinkoBtn.disabled = true;
    
    dropTokensSequentially();
}

function dropTokensSequentially() {
    let dropIndex = 0;
    const dropInterval = setInterval(() => {
        if (dropIndex < plinkoTokens.length) {
            dropToken(plinkoTokens[dropIndex]);
            dropIndex++;
        } else {
            clearInterval(dropInterval);
            
            // Wait a few seconds for the last token to settle before proceeding
            setTimeout(() => {
                plinkoRunning = false;
                
                const nextBtn = document.getElementById('next-to-hat');
                if (nextBtn) nextBtn.style.display = 'block';
                
            }, 5000); 
        }
    }, 2000); // 2 seconds between drops
}

function dropToken(finalistId) {
    const tokenGeometry = new THREE.SphereGeometry(0.2, 16, 16);
    const tokenMaterial = new THREE.MeshLambertMaterial({ color: 0xff0000 });
    const token = new THREE.Mesh(tokenGeometry, tokenMaterial);
    
    // Drop token from a random position at the top
    token.position.set((Math.random() - 0.5) * 2, 6, 0); 
    token.userData = { 
        type: 'Token', 
        finalist: finalistId, 
        velocity: 0.05, 
        assigned: false,
        lastPegPosition: new THREE.Vector3(token.position.x, 6, 0) // Used for simple lateral physics
    }; 
    token.castShadow = true;
    globalState.scene.add(token);
    
    // Start the physics simulation loop for this token
    animateToken(token);
}

function animateToken(token) {
    const animateLoop = () => {
        if (token.userData.assigned) return;

        // Simple gravity
        token.position.y -= token.userData.velocity;
        token.userData.velocity += 0.001; // Accelerate

        // Simple horizontal movement (simulating random bounce)
        // Adjust x based on a small random factor relative to y velocity
        token.position.x += (Math.random() - 0.5) * 0.05 * (token.userData.velocity * 10);
        
        // Ensure token stays within board boundaries
        if (token.position.x > 8) token.position.x = 8;
        if (token.position.x < -8) token.position.x = -8;

        // --- Collision Check (Very simplified) ---
        // Find the closest peg that is below the token's last position
        const closestPeg = globalState.scene.children
            .filter(child => child.userData.type === 'Peg' && child.position.y < token.userData.lastPegPosition.y)
            .reduce((closest, peg) => {
                const distance = token.position.distanceTo(peg.position);
                if (distance < closest.distance) {
                    closest.distance = distance;
                    closest.peg = peg;
                }
                return closest;
            }, { distance: Infinity, peg: null });

        // If close enough to a peg, simulate a bounce
        if (closestPeg.peg && closestPeg.distance < 0.35) {
            token.userData.velocity = -0.05; // Reverse Y velocity (bounce up)
            // Apply horizontal shift based on which side of the peg was hit
            const shift = token.position.x > closestPeg.peg.position.x ? 0.3 : -0.3;
            token.position.x += shift; 
            token.userData.lastPegPosition.copy(token.position);
        }

        // --- Prize Slot Assignment ---
        if (token.position.y < -9.5) {
            // Token has reached the bottom area
            
            // 1. Find the target slot (based on token's final X position)
            const targetSlot = prizeSlots.reduce((closest, slot) => {
                const distanceX = Math.abs(token.position.x - slot.position.x);
                if (distanceX < closest.distanceX) {
                    closest.distanceX = distanceX;
                    closest.slot = slot;
                }
                return closest;
            }, { distanceX: Infinity, slot: null }).slot;

            if (targetSlot) {
                // 2. Check if this slot is available
                if (!occupiedSlots.has(targetSlot.userData.prizeIndex)) {
                    // Prize Won!
                    token.userData.assigned = true; 
                    occupiedSlots.add(targetSlot.userData.prizeIndex);
                    
                    // Lock token position to the slot
                    token.position.x = targetSlot.position.x;
                    token.position.y = targetSlot.position.y + 0.5; // Sit on top of the slot
                    
                    // Update 3D Slot appearance
                    targetSlot.material.color.set(0x00aa00); // Darker Green/Won color
                    targetSlot.userData.wonBy = token.userData.finalist;
                    
                    // Update HTML Prize Pool display
                    const prizeName = targetSlot.userData.prizeName;
                    
                    // Remove prize from global available mid prizes array
                    const prizeIndexInGlobal = globalState.prizes.mid.indexOf(prizeName);
                    if (prizeIndexInGlobal > -1) {
                         globalState.prizes.mid.splice(prizeIndexInGlobal, 1);
                    }
                    
                    const poolDiv = document.getElementById('prize-pool');
                    if (poolDiv) {
                        const winnerDiv = document.createElement('div');
                        winnerDiv.className = 'finalist prize-won';
                        winnerDiv.innerHTML = `Winner ${token.userData.finalist}: **${prizeName}**`;
                        poolDiv.appendChild(winnerDiv);
                        updateUI(); // Refresh the list of remaining prizes
                    }

                } else {
                    // Slot is occupied, simulate bouncing to a random neighbor slot
                    token.position.y = -9;
                    token.userData.velocity = -0.05;
                    token.position.x += (Math.random() - 0.5) * 2; // Random horizontal shift
                }
            }
        }
        
        if (!token.userData.assigned) {
            requestAnimationFrame(animateLoop);
        }
    };
    animateLoop();
}