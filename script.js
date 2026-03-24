// Barcha savollar bazasi
let allQuestions = [];
let subjectsData = {
    musiqa_nazariyasi: [],
    cholgu_ijrochiligi: [],
    vokal_ijrochiligi: [],
    metodika_repertuar: []
};

// Test holati (State)
let usedQuestions = new Set(); 
let currentTestSet = []; 
let userAnswers = new Array(20).fill(null); 
let currentStep = 0;
let isSequentialMode = false;

// 1. Dastlabki yuklash
window.onload = async () => {
    generateChapterButtons();
    await loadAllJSONs();
};

async function loadAllJSONs() {
    try {
        const files = ['musiqa_nazariyasi.json', 'cholgu_ijrochiligi.json', 'vokal_ijrochiligi.json', 'metodika_repertuar.json'];
        for (let file of files) {
            let res = await fetch(file);
            let data = await res.json();
            let subjectName = file.split('.')[0];
            
            // Har bir savolga unikal ID qo'shamiz (Random xotirasi uchun)
            data = data.map((q, idx) => ({ ...q, id: `${subjectName}_${idx}` }));
            
            subjectsData[subjectName] = data;
            allQuestions = allQuestions.concat(data);
        }
    } catch (e) {
        console.error("Fayllarni yuklashda xatolik. Serverda ishlating (Live Server).", e);
    }
}

// 2. Ekranlarni boshqarish
function enterDashboard() {
    document.getElementById('welcome-screen').classList.replace('active', 'hidden');
    document.getElementById('dashboard-screen').classList.replace('hidden', 'active');
}

function backToDashboard() {
    document.getElementById('test-screen').classList.replace('active', 'hidden');
    document.getElementById('dashboard-screen').classList.replace('hidden', 'active');
}

function toggleChapters() {
    document.getElementById('chapters-grid').classList.toggle('hidden');
}

function generateChapterButtons() {
    const grid = document.getElementById('chapters-grid');
    for (let i = 1; i <= 40; i++) {
        let btn = document.createElement('button');
        btn.className = 'chapter-btn';
        let start = (i - 1) * 20 + 1;
        let end = i * 20;
        btn.innerText = `${start}-${end}`;
        btn.onclick = () => startSequentialTest(i);
        grid.appendChild(btn);
    }
}

// 3. Testni tayyorlash mantiqlari
function startSubjectTest(subject) {
    isSequentialMode = false;
    prepareTestSet(subjectsData[subject]);
}

function startRandomAllTest() {
    isSequentialMode = false;
    prepareTestSet(allQuestions);
}

function startSequentialTest(chapterNum) {
    isSequentialMode = true;
    let startIdx = (chapterNum - 1) * 20;
    let pool = allQuestions.slice(startIdx, startIdx + 20);
    prepareTestSet(pool, true);
}

// Savollarni va Variantlarni aralashtirish (Smart Random)
function prepareTestSet(sourcePool, isSequential = false) {
    let selectedQuestions = [];

    if (isSequential) {
        selectedQuestions = [...sourcePool];
    } else {
        // Random: Oldin ishlatilmaganlarni qidiramiz
        let available = sourcePool.filter(q => !usedQuestions.has(q.id));
        if (available.length < 20) {
            usedQuestions.clear(); // Xotira to'ldi, tozalaymiz
            available = sourcePool;
        }
        selectedQuestions = shuffleArray(available).slice(0, 20);
    }

    // Variantlarni (A, B, C, D) hamma rejimda almashtiramiz!
    currentTestSet = selectedQuestions.map(q => {
        let originalAnswerText = q.options[q.answer];
        let shuffledOptions = shuffleArray([...q.options]);
        let newAnswerIndex = shuffledOptions.indexOf(originalAnswerText);
        return { ...q, options: shuffledOptions, answer: newAnswerIndex };
    });

    initTestUI();
}

// 4. Test oynasini ishga tushirish
function initTestUI() {
    document.getElementById('dashboard-screen').classList.replace('active', 'hidden');
    document.getElementById('test-screen').classList.replace('hidden', 'active');
    
    currentStep = 0;
    userAnswers.fill(null);
    updateStats();
    buildMap();
    showQuestion(currentStep);
    window.scrollTo(0, 0);
}

// Indicator Map (Xarita) qurish
function buildMap() {
    const map = document.getElementById('indicator-map');
    map.innerHTML = '';
    for (let i = 0; i < 20; i++) {
        let dot = document.createElement('div');
        dot.className = 'dot';
        dot.id = `dot-${i}`;
        dot.innerText = i + 1;
        dot.onclick = () => showQuestion(i);
        map.appendChild(dot);
    }
    updateMapColors();
}

function updateMapColors() {
    for (let i = 0; i < 20; i++) {
        let dot = document.getElementById(`dot-${i}`);
        dot.className = 'dot'; // Reset
        if (i === currentStep) dot.classList.add('active-dot');
        
        if (userAnswers[i] !== null) {
            if (userAnswers[i].isCorrect) dot.classList.add('correct');
            else dot.classList.add('wrong');
        }
    }
}

// Savolni ekranga chiqarish
function showQuestion(index) {
    currentStep = index;
    updateMapColors();

    const area = document.getElementById('active-question-area');
    const qData = currentTestSet[index];
    
    let html = `<h3>${index + 1}. ${qData.q}</h3>`;
    
    qData.options.forEach((optText, optIdx) => {
        let btnClass = 'option-btn';
        let isDisabled = userAnswers[index] !== null ? 'disabled' : '';
        
        // Agar oldin javob berilgan bo'lsa, rangini tiklaymiz
        if (userAnswers[index] !== null && userAnswers[index].selectedIdx === optIdx) {
            btnClass += userAnswers[index].isCorrect ? ' correct-choice' : ' wrong-choice';
        }

        html += `<button class="${btnClass}" ${isDisabled} onclick="handleSelect(${index}, ${optIdx}, this)">${optText}</button>`;
    });

    area.innerHTML = html;
    checkIfAllAnswered();
}

// Javobni tanlash
function handleSelect(qIndex, optIndex, btnElement) {
    const isCorrect = optIndex === currentTestSet[qIndex].answer;
    
    userAnswers[qIndex] = { selectedIdx: optIndex, isCorrect: isCorrect };
    
    if (isCorrect) {
        btnElement.classList.add('correct-choice');
        usedQuestions.add(currentTestSet[qIndex].id); // Faqat to'g'ri topilsa "eslab" qoladi
    } else {
        btnElement.classList.add('wrong-choice'); // Faqat xato qizil bo'ladi. To'g'risi yashirin qoladi!
    }

    // Boshqa tugmalarni muzlatish
    let buttons = document.getElementById('active-question-area').querySelectorAll('.option-btn');
    buttons.forEach(b => b.disabled = true);

    updateStats();
    updateMapColors();

    // Avtomatik keyingi bo'sh savolga o'tish (0.6 soniya kutib)
    setTimeout(() => {
        let nextEmpty = userAnswers.findIndex(ans => ans === null);
        if (nextEmpty !== -1) {
            showQuestion(nextEmpty);
        } else {
            checkIfAllAnswered();
        }
    }, 600);
}

// Navigatsiya
function moveStep(step) {
    let nextStep = currentStep + step;
    if (nextStep >= 0 && nextStep < 20) {
        showQuestion(nextStep);
    }
}

function updateStats() {
    let correct = userAnswers.filter(a => a && a.isCorrect).length;
    let wrong = userAnswers.filter(a => a && !a.isCorrect).length;
    document.getElementById('stat-correct').innerText = correct;
    document.getElementById('stat-wrong').innerText = wrong;
}

function checkIfAllAnswered() {
    let isFinished = userAnswers.every(ans => ans !== null);
    if (isFinished) {
        document.getElementById('finish-btn').classList.remove('hidden');
    } else {
        document.getElementById('finish-btn').classList.add('hidden');
    }
}

// 5. Yakunlash va 100% sharti tekshiruvi
function forceFinish() {
    let correctCount = userAnswers.filter(a => a && a.isCorrect).length;
    
    if (correctCount < 20) {
        alert(`Natija: ${correctCount}/20. Sizda xatolar bor!\n\nQoida: 100% natija qayd etilmaguncha ushbu 20 ta savol qaytadan (variantlar va savollar o'rni aralashtirilib) beriladi!`);
        
        // O'sha 20 ta savolni qayta aralashtirib berish
        currentTestSet = shuffleArray(currentTestSet).map(q => {
            let originalAnswerText = q.options[q.answer];
            let shuffledOptions = shuffleArray([...q.options]);
            let newAnswerIndex = shuffledOptions.indexOf(originalAnswerText);
            return { ...q, options: shuffledOptions, answer: newAnswerIndex };
        });
        initTestUI(); // Restart
    } else {
        alert("MUKAMMAL! Siz barcha 20 ta savolga 100% to'g'ri javob berdingiz.");
        backToDashboard();
    }
}

// Yordamchi: Massivni aralashtirish
function shuffleArray(array) {
    let arr = [...array];
    for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
}


