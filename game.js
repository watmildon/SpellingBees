(function () {
    "use strict";

    // --- DOM refs ---
    const emojiDisplay = document.getElementById("emoji-display");
    const wordArea = document.getElementById("word-area");
    const letterInputsContainer = document.getElementById("letter-inputs");
    const submitBtn = document.getElementById("submit-btn");
    const feedback = document.getElementById("feedback");
    const congrats = document.getElementById("congrats");
    const congratsText = document.getElementById("congrats-text");
    const nextBtn = document.getElementById("next-btn");
    const scoreEl = document.getElementById("score");
    const highScoreEl = document.getElementById("high-score");
    const totalBeesFreedEl = document.getElementById("total-bees-freed");
    const speakBtn = document.getElementById("speak-btn");

    // --- Game state ---
    let currentWord = "";
    let revealedLetters = []; // boolean per letter position
    let wordIndex = 0;
    let shuffledList = [];
    let attempts = 0;
    let hintLevel = 0; // 0, 1, 2 — escalates with each no-reveal guess
    let score = 0;
    let highScore = parseInt(localStorage.getItem("spellingBees_highScore")) || 0;
    let totalBeesFreed = parseInt(localStorage.getItem("spellingBees_totalBeesFreed")) || 0;

    // --- Shuffle helper (Fisher-Yates) ---
    function shuffle(arr) {
        const a = arr.slice();
        for (let i = a.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [a[i], a[j]] = [a[j], a[i]];
        }
        return a;
    }

    // --- Inline SVG bee markup ---
    const BEE_SVG = `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
<g transform="rotate(8 50 55)">
<path d="M88 56L99 61L87 66Z" fill="#3b2a1a"/>
<g class="bee-wings" fill="#e4f6f1" stroke="#8fcabc" stroke-width="1.5" stroke-linejoin="round" fill-opacity="1">
<path d="M58 42C46 22 50 4 62 4C74 5 72 26 64 42Z"/>
<path d="M62 42C66 22 80 10 89 16C97 24 82 38 68 44Z"/>
</g>
<path d="M51 83L47 93M63 85L62 95M75 82L78 92" fill="none" stroke="#3b2a1a" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
<ellipse cx="46.2" cy="93.6" rx="5" ry="3.3" fill="#e4572e" transform="rotate(17 47 93)"/>
<ellipse cx="61.2" cy="95.6" rx="5" ry="3.3" fill="#e4572e" transform="rotate(5 62 95)"/>
<ellipse cx="77.2" cy="92.6" rx="5" ry="3.3" fill="#e4572e" transform="rotate(-13 78 92)"/>
<ellipse cx="62" cy="60" rx="31" ry="28" fill="#ffb627"/>
<path fill="#3b2a1a" d="M53 33.2A31 28 0 0 1 62 32Q67 60 62 88A31 28 0 0 1 53 86.8Q58 60 53 33.2Z"/>
<path fill="#3b2a1a" d="M71 33.2A31 28 0 0 1 79 36.6Q84 60 79 83.4A31 28 0 0 1 71 86.8Q76 60 71 33.2Z"/>
<path d="M22 36Q18 24 9 24M32 34Q32 21 25 16" fill="none" stroke="#3b2a1a" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
<circle cx="9" cy="24" r="4" fill="#3b2a1a"/>
<circle cx="25" cy="16" r="4" fill="#3b2a1a"/>
<circle cx="29" cy="55" r="24" fill="#ffd65c"/>
<circle cx="19" cy="52" r="5" fill="#3b2a1a"/>
<circle cx="20.6" cy="50.2" r="1.8" fill="#fff"/>
<circle cx="36" cy="52" r="5" fill="#3b2a1a"/>
<circle cx="37.6" cy="50.2" r="1.8" fill="#fff"/>
<path d="M19 60Q28 77 38 60Z" fill="#7a2320" stroke="#3b2a1a" stroke-width="2" stroke-linejoin="round"/>
<path d="M23.5 67Q28 63.5 33.5 67Q28 72 23.5 67Z" fill="#ff8a80"/>
<ellipse cx="11" cy="60" rx="4" ry="2.8" fill="#ff9a8b"/>
<ellipse cx="44" cy="60" rx="4" ry="2.8" fill="#ff9a8b"/>
</g>
</svg>`;

    // --- Speak the current word using Web Speech API ---
    function speakWord() {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(currentWord);
        utterance.rate = 0.7;
        utterance.lang = "en-US";
        window.speechSynthesis.speak(utterance);
    }

    // --- Build the letter slots with bee overlays ---
    function buildWordArea(word) {
        wordArea.innerHTML = "";
        // Scale down slots for long words so they always fit on one line
        const scale = Math.min(1, 9 / word.length);
        wordArea.style.setProperty("--slot-scale", scale);
        for (let i = 0; i < word.length; i++) {
            const slot = document.createElement("div");
            slot.className = "letter-slot";

            const letterEl = document.createElement("span");
            letterEl.className = "letter-char";
            letterEl.textContent = word[i];

            const beeEl = document.createElement("div");
            beeEl.className = "bee";
            beeEl.innerHTML = BEE_SVG;

            slot.appendChild(letterEl);
            slot.appendChild(beeEl);
            wordArea.appendChild(slot);
        }
    }

    // --- Build individual letter input boxes ---
    function buildLetterInputs(word) {
        letterInputsContainer.innerHTML = "";
        // Scale down for long words so they fit on one line
        const scale = Math.min(1, 9 / word.length);
        letterInputsContainer.style.setProperty("--input-scale", scale);
        for (let i = 0; i < word.length; i++) {
            const input = document.createElement("input");
            input.type = "text";
            input.className = "letter-input";
            input.maxLength = 1;
            input.autocomplete = "off";
            input.setAttribute("autocapitalize", "off");
            input.setAttribute("spellcheck", "false");
            input.dataset.index = i;

            input.addEventListener("input", handleLetterInput);
            input.addEventListener("keydown", handleLetterKeydown);
            input.addEventListener("focus", handleLetterFocus);

            letterInputsContainer.appendChild(input);
        }
    }

    // --- Get all letter input elements ---
    function getLetterInputs() {
        return letterInputsContainer.querySelectorAll(".letter-input");
    }

    // --- Focus the first unrevealed empty input ---
    function focusFirstEmpty() {
        const inputs = getLetterInputs();
        for (let i = 0; i < inputs.length; i++) {
            if (!revealedLetters[i] && !inputs[i].value) {
                inputs[i].focus();
                return;
            }
        }
        // All filled — focus last unrevealed
        for (let i = inputs.length - 1; i >= 0; i--) {
            if (!revealedLetters[i]) {
                inputs[i].focus();
                return;
            }
        }
    }

    // --- Handle typing a letter ---
    function handleLetterInput(e) {
        const input = e.target;
        const val = input.value;

        // Only allow letters
        if (val && !/^[a-zA-Z]$/.test(val)) {
            input.value = "";
            return;
        }

        if (val) {
            input.classList.add("filled");
            // Auto-advance to next unrevealed empty input
            const idx = parseInt(input.dataset.index);
            const inputs = getLetterInputs();
            for (let i = idx + 1; i < inputs.length; i++) {
                if (!revealedLetters[i] && !inputs[i].value) {
                    inputs[i].focus();
                    return;
                }
            }
        } else {
            input.classList.remove("filled");
        }
    }

    // --- Handle keydown on letter inputs ---
    function handleLetterKeydown(e) {
        const input = e.target;
        const idx = parseInt(input.dataset.index);
        const inputs = getLetterInputs();

        if (e.key === "Backspace") {
            if (input.value) {
                // Clear current
                input.value = "";
                input.classList.remove("filled");
                e.preventDefault();
            } else {
                // Move to previous unrevealed input
                for (let i = idx - 1; i >= 0; i--) {
                    if (!revealedLetters[i]) {
                        inputs[i].focus();
                        inputs[i].value = "";
                        inputs[i].classList.remove("filled");
                        e.preventDefault();
                        return;
                    }
                }
            }
        } else if (e.key === "ArrowLeft") {
            for (let i = idx - 1; i >= 0; i--) {
                if (!revealedLetters[i]) {
                    inputs[i].focus();
                    return;
                }
            }
        } else if (e.key === "ArrowRight") {
            for (let i = idx + 1; i < inputs.length; i++) {
                if (!revealedLetters[i]) {
                    inputs[i].focus();
                    return;
                }
            }
        } else if (e.key === "Enter") {
            e.preventDefault();
            handleSubmit();
        } else if (/^[a-zA-Z]$/.test(e.key) && input.value) {
            // Replace current letter and advance
            input.value = e.key;
            input.classList.add("filled");
            e.preventDefault();
            const nextInputs = getLetterInputs();
            for (let i = idx + 1; i < nextInputs.length; i++) {
                if (!revealedLetters[i] && !nextInputs[i].value) {
                    nextInputs[i].focus();
                    return;
                }
            }
        }
    }

    // --- Prevent focusing on revealed inputs ---
    function handleLetterFocus(e) {
        const idx = parseInt(e.target.dataset.index);
        if (revealedLetters[idx]) {
            // Redirect focus to first unrevealed empty input
            focusFirstEmpty();
        }
    }

    // --- Collect guess from individual inputs ---
    function collectGuess() {
        const inputs = getLetterInputs();
        let guess = "";
        for (let i = 0; i < inputs.length; i++) {
            if (revealedLetters[i]) {
                guess += currentWord[i];
            } else {
                guess += inputs[i].value || " ";
            }
        }
        return guess;
    }

    // --- Reveal letters by flying bees away ---
    // Returns the number of newly revealed letters this turn.
    function revealMatching(guess) {
        let newReveals = 0;
        let revealOrder = 0;

        const slots = wordArea.querySelectorAll(".letter-slot");
        const guessLower = guess.toLowerCase();
        const wordLower = currentWord.toLowerCase();

        // Check each position independently
        for (let i = 0; i < wordLower.length; i++) {
            if (!revealedLetters[i] && guessLower[i] === wordLower[i]) {
                revealedLetters[i] = true;
                newReveals++;

                const slot = slots[i];
                const bee = slot.querySelector(".bee");

                // Clear any peek hint classes so fly-away can take over
                bee.classList.remove("peek-1", "peek-2", "peek-3");

                // Randomize fly direction
                const flyX = (Math.random() - 0.5) * 200;
                const flyY = -(100 + Math.random() * 200);
                const flyRot = (Math.random() - 0.5) * 120;
                bee.style.setProperty("--fly-x", flyX + "px");
                bee.style.setProperty("--fly-y", flyY + "px");
                bee.style.setProperty("--fly-rot", flyRot + "deg");

                // Stagger slightly based on reveal order
                bee.style.animationDelay = (revealOrder * 0.07) + "s";
                bee.classList.add("fly-away");
                revealOrder++;

                // After animation, mark slot revealed
                slot.classList.add("revealed");
            }
        }

        if (newReveals > 0) {
            totalBeesFreed += newReveals;
            localStorage.setItem("spellingBees_totalBeesFreed", totalBeesFreed);
            updateScoreDisplay();
        }

        return newReveals;
    }

    function allRevealed() {
        return revealedLetters.every(Boolean);
    }

    function updateScoreDisplay() {
        scoreEl.textContent = score;
        highScoreEl.textContent = highScore;
        totalBeesFreedEl.textContent = totalBeesFreed;
    }

    // --- Update letter inputs after a reveal ---
    function syncInputsAfterReveal() {
        const inputs = getLetterInputs();
        for (let i = 0; i < inputs.length; i++) {
            if (revealedLetters[i]) {
                inputs[i].value = currentWord[i].toUpperCase();
                inputs[i].classList.add("revealed");
                inputs[i].classList.remove("filled");
                inputs[i].disabled = true;
            } else {
                inputs[i].value = "";
                inputs[i].classList.remove("filled");
                inputs[i].disabled = false;
            }
        }
    }

    // --- Load a round ---
    function loadRound() {
        if (wordIndex >= shuffledList.length) {
            shuffledList = shuffle(WORD_LIST);
            wordIndex = 0;
        }

        const [emoji, word] = shuffledList[wordIndex];
        currentWord = word;
        revealedLetters = new Array(word.length).fill(false);
        attempts = 0;
        hintLevel = 0;

        emojiDisplay.textContent = emoji;
        buildWordArea(word);
        buildLetterInputs(word);
        feedback.textContent = "";
        feedback.className = "feedback";
        submitBtn.disabled = false;
        focusFirstEmpty();
    }

    // --- Check if all unrevealed inputs are filled ---
    function allInputsFilled() {
        const inputs = getLetterInputs();
        for (let i = 0; i < inputs.length; i++) {
            if (!revealedLetters[i] && !inputs[i].value) {
                return false;
            }
        }
        return true;
    }

    // --- Submit guess ---
    function handleSubmit() {
        if (!allInputsFilled()) {
            feedback.textContent = "Fill in every letter first!";
            feedback.className = "feedback try-again";
            focusFirstEmpty();
            return;
        }
        const guess = collectGuess();

        attempts++;
        const newReveals = revealMatching(guess);

        if (allRevealed()) {
            // Word complete — add freed bees to streak
            score += newReveals;
            if (score > highScore) {
                highScore = score;
                localStorage.setItem("spellingBees_highScore", highScore);
            }
            updateScoreDisplay();

            feedback.textContent = "";
            feedback.className = "feedback success";
            syncInputsAfterReveal();
            submitBtn.disabled = true;

            // Show congrats after bee animations finish
            const delay = currentWord.length * 70 + 800;
            setTimeout(function () {
                showCongrats();
            }, delay);
        } else if (newReveals > 0) {
            // Some letters right, some wrong — streak breaks
            hintLevel = 0;
            score = 0;
            updateScoreDisplay();
            const remaining = revealedLetters.filter(function (r) { return !r; }).length;
            feedback.textContent = "Nice! " + remaining + " letter" + (remaining !== 1 ? "s" : "") + " left. Try again!";
            feedback.className = "feedback try-again";
            syncInputsAfterReveal();
            focusFirstEmpty();
        } else {
            // No letters right — streak breaks
            score = 0;
            updateScoreDisplay();
            feedback.textContent = "Not quite \u2014 try again!";
            feedback.className = "feedback try-again";
            syncInputsAfterReveal();
            focusFirstEmpty();

            // Escalating hint: peek the first unrevealed bee
            var peekClass = "peek-" + (Math.min(hintLevel, 2) + 1);
            hintLevel = Math.min(hintLevel + 1, 2);
            var slots = wordArea.querySelectorAll(".letter-slot");
            for (var i = 0; i < slots.length; i++) {
                if (!revealedLetters[i]) {
                    var bee = slots[i].querySelector(".bee");
                    bee.classList.remove("peek-1", "peek-2", "peek-3");
                    // Force reflow so the animation can retrigger
                    void bee.offsetWidth;
                    bee.classList.add(peekClass);
                    break;
                }
            }
        }
    }

    // --- Congrats ---
    function showCongrats() {
        const messages = [
            "Great spelling! \uD83C\uDF1F",
            "You did it! \uD83C\uDF89",
            "Wonderful! \u2B50",
            "Amazing work! \uD83C\uDFC6",
            "Bee-utiful! \uD83D\uDC1D",
            "Super speller! \uD83D\uDCAA",
        ];
        congratsText.textContent = messages[Math.floor(Math.random() * messages.length)];
        congrats.classList.add("visible");
        nextBtn.focus();
    }

    function hideCongrats() {
        congrats.classList.remove("visible");
    }

    function nextRound() {
        hideCongrats();
        wordIndex++;
        loadRound();
    }

    // --- Event listeners ---
    submitBtn.addEventListener("click", handleSubmit);
    nextBtn.addEventListener("click", nextRound);
    speakBtn.addEventListener("click", speakWord);

    // --- Init ---
    updateScoreDisplay();
    shuffledList = shuffle(WORD_LIST);
    loadRound();
})();
