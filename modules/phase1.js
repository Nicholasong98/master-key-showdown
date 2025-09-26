// modules/phase1.js - Logic for Phase 1 (Lucky 15 Selection)

let globalState = {}; 
let isRevealing = false;
const TOTAL_ROUNDS = 15;
let ticketsRemainingToSelect = TOTAL_ROUNDS; // Start at 15 and counts down to 0
let animationInterval = null; 

export function startPhase(state) {
    globalState = state; 
    
    // Calculate how many tickets are left to select based on the tickets array size
    // Initial tickets.length = 150. After 1 selection, it's 149.
    ticketsRemainingToSelect = TOTAL_ROUNDS - (150 - globalState.tickets.length); 
    ticketsRemainingToSelect = Math.max(0, ticketsRemainingToSelect); // Clamp at 0
    
    isRevealing = false;
    
    globalState.clearEliminationAnimation(); 
    
    // UI elements initialization
    const historyContainer = document.getElementById('revealed-history');
    const historyList = document.getElementById('history-list');

    setupEventListeners();
    
    // Re-initialize state display
    if (historyContainer && ticketsRemainingToSelect === TOTAL_ROUNDS) {
        historyContainer.style.display = 'none';
    }
    if (historyList) historyList.innerHTML = '';
    
    updateUI();
}

function setupEventListeners() {
    // Button ID changed to 'select-ticket'
    const btn = document.getElementById('select-ticket');
    if (btn) btn.onclick = handleSelectTicket;
    
    const proceedBtn = document.getElementById('proceed-to-phase2');
    if (proceedBtn) proceedBtn.onclick = globalState.proceedToPhase2;
}

function updateUI() {
    const { finalists } = globalState;
    
    // Display the countdown (15, 14, 13, ..., 1, 0)
    document.getElementById('remaining-count').textContent = `Remaining: ${ticketsRemainingToSelect}`;
    
    const selectBtn = document.getElementById('select-ticket');
    const proceedBtn = document.getElementById('proceed-to-phase2');
    
    if (ticketsRemainingToSelect <= 0) { 
        if (selectBtn) selectBtn.style.display = 'none';
        if (proceedBtn) proceedBtn.style.display = 'block';
        
        // Display the final 15 selected tickets
        document.getElementById('finalists-list').innerHTML = finalists.map(t => `<div class="finalist">${t}</div>`).join('');
    } else {
        if (selectBtn) selectBtn.style.display = 'block';
        if (selectBtn) selectBtn.disabled = isRevealing;
        if (proceedBtn) proceedBtn.style.display = 'none';
    }
}


function handleSelectTicket() {
    if (isRevealing || ticketsRemainingToSelect <= 0) return; 

    isRevealing = true;
    document.getElementById('select-ticket').disabled = true;

    // Current Round is 1, 2, 3, ...
    const currentRoundDisplay = TOTAL_ROUNDS - ticketsRemainingToSelect + 1;
    
    // 1. Logic to select the ticket
    const selectedIndex = Math.floor(Math.random() * globalState.tickets.length);
    const selectedTicket = globalState.tickets[selectedIndex];
    
    // 2. Start the Hype Animation in 3D and HTML
    globalState.startEliminationAnimation("ROLLING..."); 
    
    const display = document.getElementById('digit-display');
    if (display) {
        display.innerHTML = `<span style="font-size: 0.5em;">ROUND ${currentRoundDisplay}:</span> <br> <span id="scrolling-number">000000</span>`; 
        display.classList.add('prize-won'); 
    }
    
    const scrollingDisplay = document.getElementById('scrolling-number');
    if (scrollingDisplay) {
        animationInterval = setInterval(() => {
            const randomNum = Math.floor(100000 + Math.random() * 900000).toString().padStart(6, '0');
            scrollingDisplay.textContent = randomNum;
            globalState.startEliminationAnimation(randomNum); 
        }, 100); 
    }

    // 3. Update History List (pending state)
    const historyList = document.getElementById('history-list');
    const newHistoryItem = document.createElement('div');
    newHistoryItem.className = 'history-item pending';
    newHistoryItem.innerHTML = `Round ${currentRoundDisplay}: Selecting <span class="history-digit">--ROLLING--</span>`;
    if (historyList) {
        historyList.prepend(newHistoryItem);
        document.getElementById('revealed-history').style.display = 'block';
    }

    // 4. 3-second delay (The Reveal)
    setTimeout(() => {
        // Stop the scrolling animation
        clearInterval(animationInterval);
        
        // Remove the ticket from the global pool (it's "selected" out of the main pool)
        globalState.tickets.splice(selectedIndex, 1);
        
        // Add the selected ticket to the final list of finalists
        globalState.finalists.push(selectedTicket);
        
        // Update the 3D text (Wording Change)
        globalState.stopEliminationAnimation(`SELECTED: ${selectedTicket}`); 

        // Update the HTML display (Wording Change)
        if (scrollingDisplay) {
            scrollingDisplay.textContent = selectedTicket;
        }
        if (display) {
            display.innerHTML = `SELECTED: <br> <span style="color: #7FFF00;">${selectedTicket}</span>`; 
            display.classList.remove('prize-won');
        }
        
        // Finalize the history item (Wording Change)
        ticketsRemainingToSelect--;
        newHistoryItem.classList.remove('pending');
        newHistoryItem.classList.add('revealed');
        // Final history wording: remove "Eliminated"
        newHistoryItem.innerHTML = `Round ${currentRoundDisplay}: Ticket <span class="history-digit">${selectedTicket}</span>`;
        
        
        if (ticketsRemainingToSelect > 0) {
            setTimeout(globalState.clearEliminationAnimation, 1000);
        }

        isRevealing = false;
        updateUI();

    }, 3000); 
}