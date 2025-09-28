// modules/phase1.js - Logic for Phase 1 (Lucky 15 Selection)

import { GAME_CONFIG, UI_CONFIG, ERROR_MESSAGES } from '../constants.js';

let globalState = {}; 
let isRevealing = false;
let ticketsRemainingToSelect = GAME_CONFIG.TOTAL_ROUNDS;
let animationInterval = null;
let domCache = {}; // Cache for DOM elements to avoid repeated queries 

export function startPhase(state) {
    globalState = state; 
    
    try {
        // Calculate how many tickets are left to select based on the tickets array size
        ticketsRemainingToSelect = GAME_CONFIG.TOTAL_ROUNDS - (GAME_CONFIG.TOTAL_TICKETS - globalState.tickets.length); 
        ticketsRemainingToSelect = Math.max(0, ticketsRemainingToSelect);
        
        isRevealing = false;
        
        // Clear any existing animations
        if (globalState.clearEliminationAnimation) {
            globalState.clearEliminationAnimation();
        }
        
        // Clear any existing intervals
        if (animationInterval) {
            globalState.resourceManager?.clearInterval(animationInterval);
            animationInterval = null;
        }
        
        // Initialize DOM cache
        initializeDOMCache();
        
        setupEventListeners();
        
        // Re-initialize state display
        if (domCache.historyContainer && ticketsRemainingToSelect === GAME_CONFIG.TOTAL_ROUNDS) {
            domCache.historyContainer.style.display = 'none';
        }
        if (domCache.historyList) {
            domCache.historyList.innerHTML = '';
        }
        
        updateUI();
        
    } catch (error) {
        if (globalState.ErrorHandler) {
            globalState.ErrorHandler.handle(error, 'phase1.startPhase');
        } else {
            console.error('Phase 1 initialization error:', error);
        }
    }
}

function initializeDOMCache() {
    domCache = {
        selectBtn: document.getElementById('select-ticket'),
        proceedBtn: document.getElementById('proceed-to-phase2'),
        remainingCount: document.getElementById('remaining-count'),
        digitDisplay: document.getElementById('digit-display'),
        scrollingNumber: document.getElementById('scrolling-number'),
        historyContainer: document.getElementById('revealed-history'),
        historyList: document.getElementById('history-list'),
        finalistsList: document.getElementById('finalists-list')
    };
}

function setupEventListeners() {
    // Use cached DOM elements
    if (domCache.selectBtn) {
        domCache.selectBtn.onclick = handleSelectTicket;
    }
    
    if (domCache.proceedBtn && globalState.proceedToPhase2) {
        domCache.proceedBtn.onclick = globalState.proceedToPhase2;
    }
}

function updateUI() {
    const { finalists } = globalState;
    
    try {
        // Display the countdown
        if (domCache.remainingCount) {
            domCache.remainingCount.textContent = `Remaining: ${ticketsRemainingToSelect}`;
        }
        
        if (ticketsRemainingToSelect <= 0) { 
            if (domCache.selectBtn) domCache.selectBtn.style.display = 'none';
            if (domCache.proceedBtn) domCache.proceedBtn.style.display = 'block';
            
            // Display the final selected tickets
            if (domCache.finalistsList) {
                domCache.finalistsList.innerHTML = finalists.map(t => `<div class="finalist">${t}</div>`).join('');
            }
        } else {
            if (domCache.selectBtn) {
                domCache.selectBtn.style.display = 'block';
                domCache.selectBtn.disabled = isRevealing;
            }
            if (domCache.proceedBtn) domCache.proceedBtn.style.display = 'none';
        }
    } catch (error) {
        if (globalState.ErrorHandler) {
            globalState.ErrorHandler.handle(error, 'phase1.updateUI');
        } else {
            console.error('UI update error:', error);
        }
    }
}


function handleSelectTicket() {
    // Prevent multiple simultaneous selections
    if (isRevealing || ticketsRemainingToSelect <= 0) return; 

    try {
        isRevealing = true;
        if (domCache.selectBtn) domCache.selectBtn.disabled = true;

        // Current Round is 1, 2, 3, ...
        const currentRoundDisplay = GAME_CONFIG.TOTAL_ROUNDS - ticketsRemainingToSelect + 1;
        
        // 1. Logic to select the ticket
        const selectedIndex = Math.floor(Math.random() * globalState.tickets.length);
        const selectedTicket = globalState.tickets[selectedIndex];
        
        // 2. Start the Hype Animation in 3D and HTML
        if (globalState.startEliminationAnimation) {
            globalState.startEliminationAnimation("ROLLING..."); 
        }
        
        if (domCache.digitDisplay) {
            domCache.digitDisplay.innerHTML = `<span style="font-size: 0.5em;">ROUND ${currentRoundDisplay}:</span> <br> <span id="scrolling-number">000000</span>`; 
            domCache.digitDisplay.classList.add('prize-won'); 
        }
        
        // Update scrolling display reference
        domCache.scrollingNumber = document.getElementById('scrolling-number');
        
        if (domCache.scrollingNumber) {
            animationInterval = globalState.resourceManager?.addInterval(() => {
                const randomNum = Math.floor(100000 + Math.random() * 900000).toString().padStart(6, '0');
                domCache.scrollingNumber.textContent = randomNum;
                if (globalState.startEliminationAnimation) {
                    globalState.startEliminationAnimation(randomNum); 
                }
            }, UI_CONFIG.ANIMATION_FRAME_RATE) || setInterval(() => {
                const randomNum = Math.floor(100000 + Math.random() * 900000).toString().padStart(6, '0');
                domCache.scrollingNumber.textContent = randomNum;
                if (globalState.startEliminationAnimation) {
                    globalState.startEliminationAnimation(randomNum); 
                }
            }, UI_CONFIG.ANIMATION_FRAME_RATE);
        }

        // 3. Update History List (pending state)
        if (domCache.historyList) {
            const newHistoryItem = document.createElement('div');
            newHistoryItem.className = 'history-item pending';
            newHistoryItem.innerHTML = `Round ${currentRoundDisplay}: Selecting <span class="history-digit">--ROLLING--</span>`;
            domCache.historyList.prepend(newHistoryItem);
            if (domCache.historyContainer) {
                domCache.historyContainer.style.display = 'block';
            }
        }

        // 4. Animation delay (The Reveal)
        setTimeout(() => {
            try {
                // Stop the scrolling animation
                if (animationInterval) {
                    globalState.resourceManager?.clearInterval(animationInterval);
                    animationInterval = null;
                }
                
                // Remove the ticket from the global pool
                globalState.tickets.splice(selectedIndex, 1);
                
                // Add the selected ticket to the final list of finalists
                globalState.finalists.push(selectedTicket);
                
                // Use the green selection function
                if (globalState.stopSelectionAnimation) {
                    globalState.stopSelectionAnimation(selectedTicket); 
                }

                // Update the HTML display
                if (domCache.scrollingNumber) {
                    domCache.scrollingNumber.textContent = selectedTicket;
                }
                if (domCache.digitDisplay) {
                    domCache.digitDisplay.innerHTML = `SELECTED: <br> <span style="color: #7FFF00;">${selectedTicket}</span>`; 
                    domCache.digitDisplay.classList.remove('prize-won');
                }
                
                // Finalize the history item
                ticketsRemainingToSelect--;
                if (domCache.historyList && domCache.historyList.firstChild) {
                    const historyItem = domCache.historyList.firstChild;
                    historyItem.classList.remove('pending');
                    historyItem.classList.add('revealed');
                    historyItem.innerHTML = `Round ${currentRoundDisplay}: Ticket <span class="history-digit">${selectedTicket}</span>`;
                }
                
                if (ticketsRemainingToSelect > 0 && globalState.clearEliminationAnimation) {
                    setTimeout(globalState.clearEliminationAnimation, 1000);
                }

                isRevealing = false;
                updateUI();
                
            } catch (error) {
                isRevealing = false;
                if (globalState.ErrorHandler) {
                    globalState.ErrorHandler.handle(error, 'phase1.handleSelectTicket.reveal');
                } else {
                    console.error('Reveal error:', error);
                }
            }
        }, GAME_CONFIG.ANIMATION_DURATION);
        
    } catch (error) {
        isRevealing = false;
        if (globalState.ErrorHandler) {
            globalState.ErrorHandler.handle(error, 'phase1.handleSelectTicket');
        } else {
            console.error('Selection error:', error);
        }
    }
}