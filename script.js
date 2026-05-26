/**
 * CGPA Flow - Student Academic Dashboard Logic
 * Core functionality: Semester Management, SGPA/CGPA calculations,
 * LocalStorage persistence, Chart.js grade distribution, and PDF Export.
 */

// Grade to Point Mapping
const GRADE_POINTS = {
    'O': 10,
    'A+': 9,
    'A': 8,
    'B+': 7,
    'B': 6,
    'C': 5,
    'F': 0
};

// Colors matching the theme for Chart.js
const CHART_COLORS = {
    'O': '#34d399',   // Green
    'A+': '#60a5fa',  // Blue
    'A': '#818cf8',   // Indigo
    'B+': '#a78bfa',  // Purple
    'B': '#fbbf24',   // Amber
    'C': '#f472b6',   // Pink
    'F': '#f87171'    // Red
};

// Initial state structure
let state = {
    currentSemesterId: 'sem-1',
    semesters: [
        {
            id: 'sem-1',
            name: 'Semester 1',
            subjects: []
        }
    ],
    theme: 'dark'
};

// Global chart instance
let gradeChartInstance = null;

// ==========================================================================
// STATE MANAGEMENT & LOCAL STORAGE
// ==========================================================================

/**
 * Loads the application state from local storage.
 */
function loadState() {
    const savedState = localStorage.getItem('cgpaFlowState');
    if (savedState) {
        try {
            state = JSON.parse(savedState);
            // Ensure basic structures exist
            if (!state.semesters || state.semesters.length === 0) {
                resetToDefaultState();
            }
        } catch (e) {
            console.error('Failed to parse saved state, resetting to default.', e);
            resetToDefaultState();
        }
    } else {
        resetToDefaultState();
    }
}

/**
 * Saves the application state to local storage.
 */
function saveState() {
    localStorage.setItem('cgpaFlowState', JSON.stringify(state));
}

/**
 * Resets state to default structure.
 */
function resetToDefaultState() {
    state = {
        currentSemesterId: 'sem-1',
        semesters: [
            {
                id: 'sem-1',
                name: 'Semester 1',
                subjects: [
                    { id: 'sub-1', name: 'Mathematics I', credits: 4, grade: 'O' },
                    { id: 'sub-2', name: 'Computer Programming', credits: 3, grade: 'A+' },
                    { id: 'sub-3', name: 'Engineering Physics', credits: 3, grade: 'A' }
                ]
            }
        ],
        theme: 'dark'
    };
    saveState();
}

// ==========================================================================
// CALCULATION LOGIC
// ==========================================================================

/**
 * Calculates SGPA (Semester Grade Point Average) for a single semester.
 * SGPA = Sum(Credits * GradePoints) / Sum(Credits)
 */
function calculateSemesterSgpa(semester) {
    if (!semester.subjects || semester.subjects.length === 0) {
        return { sgpa: 0, credits: 0, points: 0 };
    }

    let totalCredits = 0;
    let totalPointsEarned = 0;

    semester.subjects.forEach(subject => {
        const credits = parseFloat(subject.credits) || 0;
        const gradePoint = GRADE_POINTS[subject.grade] !== undefined ? GRADE_POINTS[subject.grade] : 0;
        totalCredits += credits;
        totalPointsEarned += credits * gradePoint;
    });

    const sgpa = totalCredits > 0 ? (totalPointsEarned / totalCredits) : 0;

    return {
        sgpa: parseFloat(sgpa.toFixed(2)),
        credits: totalCredits,
        points: totalPointsEarned
    };
}

/**
 * Calculates overall CGPA (Cumulative Grade Point Average) across all semesters.
 * CGPA = Sum(Semester SGPA * Semester Credits) / Sum(Semester Credits)
 */
function calculateOverallCgpa() {
    let totalCredits = 0;
    let totalPointsEarned = 0;

    state.semesters.forEach(sem => {
        const stats = calculateSemesterSgpa(sem);
        totalCredits += stats.credits;
        totalPointsEarned += stats.points;
    });

    const cgpa = totalCredits > 0 ? (totalPointsEarned / totalCredits) : 0;

    return {
        cgpa: parseFloat(cgpa.toFixed(2)),
        credits: totalCredits,
        points: totalPointsEarned
    };
}

// ==========================================================================
// RENDERING & INTERFACE MANAGEMENT
// ==========================================================================

/**
 * Renders the list of semesters in the sidebar.
 */
function renderSemesterList() {
    const listContainer = document.getElementById('semesterList');
    listContainer.innerHTML = '';

    state.semesters.forEach(sem => {
        const li = document.createElement('li');
        li.className = `semester-item ${sem.id === state.currentSemesterId ? 'active' : ''}`;
        li.dataset.id = sem.id;
        
        const nameSpan = document.createElement('span');
        nameSpan.textContent = sem.name;
        li.appendChild(nameSpan);

        // Calculate mini stats for display in list
        const stats = calculateSemesterSgpa(sem);
        if (stats.credits > 0) {
            const badge = document.createElement('span');
            badge.className = 'badge';
            badge.style.fontSize = '0.7rem';
            badge.style.padding = '2px 8px';
            badge.textContent = `GPA: ${stats.sgpa}`;
            li.appendChild(badge);
        }

        // Add switch semester event
        li.addEventListener('click', () => {
            state.currentSemesterId = sem.id;
            saveState();
            renderActiveSemester();
            renderAnalytics();
            // Close mobile menu if open
            document.getElementById('sidebar').classList.remove('open');
        });

        listContainer.appendChild(li);
    });
}

/**
 * Renders the active semester subjects form and subjects table.
 */
function renderActiveSemester() {
    const activeSem = state.semesters.find(s => s.id === state.currentSemesterId);
    if (!activeSem) return;

    // Update active semester title
    document.getElementById('activeSemesterTitle').textContent = activeSem.name;

    // Render subjects table rows
    const tbody = document.getElementById('subjectsTableBody');
    tbody.innerHTML = '';

    const emptyState = document.getElementById('emptyState');
    const tableElement = document.getElementById('subjectsTable');

    if (!activeSem.subjects || activeSem.subjects.length === 0) {
        emptyState.style.display = 'flex';
        tableElement.style.display = 'none';
        document.getElementById('subjectCountBadge').textContent = '0 Courses';
    } else {
        emptyState.style.display = 'none';
        tableElement.style.display = 'table';
        document.getElementById('subjectCountBadge').textContent = `${activeSem.subjects.length} Course${activeSem.subjects.length > 1 ? 's' : ''}`;

        activeSem.subjects.forEach((subject, index) => {
            const tr = document.createElement('tr');
            
            // Set grade level class for badge style
            let badgeClass = 'warn';
            const pt = GRADE_POINTS[subject.grade];
            if (pt >= 9) badgeClass = 'excellent';
            else if (pt >= 8) badgeClass = 'great';
            else if (pt >= 6) badgeClass = 'good';

            tr.innerHTML = `
                <td class="subject-title">${escapeHtml(subject.name)}</td>
                <td>${subject.credits}</td>
                <td>
                    <span class="grade-badge ${badgeClass}">${subject.grade}</span>
                </td>
                <td>${subject.credits * GRADE_POINTS[subject.grade]}</td>
                <td class="text-right">
                    <button class="btn-icon-delete" data-id="${subject.id}" title="Remove Subject">
                        <i data-lucide="trash-2"></i>
                    </button>
                </td>
            `;

            // Delete subject listener
            tr.querySelector('.btn-icon-delete').addEventListener('click', (e) => {
                const subId = e.currentTarget.dataset.id;
                deleteSubject(subId);
            });

            tbody.appendChild(tr);
        });
    }

    // Refresh lucide icons
    lucide.createIcons();
    renderSemesterList();
}

/**
 * Helper to escape HTML and prevent XSS
 */
function escapeHtml(str) {
    return str.replace(/&/g, "&amp;")
              .replace(/</g, "&lt;")
              .replace(/>/g, "&gt;")
              .replace(/"/g, "&quot;")
              .replace(/'/g, "&#039;");
}

/**
 * Renders stats, gauges, charts, and motivational cards.
 */
function renderAnalytics() {
    const activeSem = state.semesters.find(s => s.id === state.currentSemesterId);
    if (!activeSem) return;

    // 1. Current Semester Stats
    const semStats = calculateSemesterSgpa(activeSem);
    document.getElementById('semesterSgpaVal').textContent = semStats.sgpa.toFixed(2);
    document.getElementById('semCreditsVal').textContent = semStats.credits;
    document.getElementById('semPointsVal').textContent = semStats.points;

    // 2. Cumulative Stats
    const cumulativeStats = calculateOverallCgpa();
    document.getElementById('overallCgpaVal').textContent = cumulativeStats.cgpa.toFixed(2);
    document.getElementById('overallCreditsVal').textContent = cumulativeStats.credits;
    document.getElementById('overallPointsVal').textContent = cumulativeStats.points;

    // Update SVG Ring (Max CGPA is 10.0)
    const ring = document.getElementById('overallCgpaRing');
    const radius = ring.r.baseVal.value;
    const circumference = 2 * Math.PI * radius;
    
    // Set dashoffset based on CGPA percentage (out of 10)
    const percent = Math.min(Math.max(cumulativeStats.cgpa / 10, 0), 1);
    const offset = circumference - (percent * circumference);
    ring.style.strokeDasharray = `${circumference} ${circumference}`;
    ring.style.strokeDashoffset = offset;

    // 3. Motivational Message
    updateMotivationWidget(cumulativeStats.cgpa);

    // 4. Update Pie/Doughnut Chart
    updateGradeChart();
}

/**
 * Updates the motivation card details depending on the overall CGPA.
 */
function updateMotivationWidget(cgpa) {
    const heading = document.getElementById('motivationHeading');
    const text = document.getElementById('motivationText');
    const icon = document.getElementById('motivationIcon');
    const card = document.getElementById('motivationalCard');
    
    // Check if they have entered any courses
    const cumulativeStats = calculateOverallCgpa();
    if (cumulativeStats.credits === 0) {
        heading.textContent = "Let's Get Started!";
        text.textContent = "Add subjects and grades to calculate your scores and see your status.";
        icon.setAttribute('data-lucide', 'award');
        card.style.borderLeftColor = 'var(--color-primary)';
        lucide.createIcons();
        return;
    }

    if (cgpa >= 9.0) {
        heading.textContent = "Excellent!";
        text.textContent = "Outstanding academic performance! You are demonstrating exemplary dedication. Keep up the brilliant work!";
        icon.setAttribute('data-lucide', 'sparkles');
        card.style.borderLeftColor = '#10b981'; // Emerald
    } else if (cgpa >= 8.0) {
        heading.textContent = "Great Job!";
        text.textContent = "Fantastic effort! Your performance is highly commendable. You are on the path to top honors.";
        icon.setAttribute('data-lucide', 'thumbs-up');
        card.style.borderLeftColor = '#3b82f6'; // Blue
    } else if (cgpa >= 7.0) {
        heading.textContent = "Good Work!";
        text.textContent = "Steady progress! You are doing well. With a little more focus, you can climb even higher.";
        icon.setAttribute('data-lucide', 'trending-up');
        card.style.borderLeftColor = '#fbbf24'; // Amber
    } else {
        heading.textContent = "Need Improvement";
        text.textContent = "Keep working hard! Focus on subjects that challenge you. Consistent effort will definitely elevate your grades.";
        icon.setAttribute('data-lucide', 'alert-circle');
        card.style.borderLeftColor = '#ef4444'; // Red
    }
    
    lucide.createIcons();
}

/**
 * Renders or updates the Chart.js Grade Distribution doughnut chart.
 */
function updateGradeChart() {
    const canvas = document.getElementById('gradeChart');
    if (!canvas) return;

    // Aggregate grades across the active semester
    const activeSem = state.semesters.find(s => s.id === state.currentSemesterId);
    const gradeCounts = { 'O': 0, 'A+': 0, 'A': 0, 'B+': 0, 'B': 0, 'C': 0, 'F': 0 };
    
    let hasData = false;
    if (activeSem && activeSem.subjects) {
        activeSem.subjects.forEach(sub => {
            if (gradeCounts[sub.grade] !== undefined) {
                gradeCounts[sub.grade] += 1;
                hasData = true;
            }
        });
    }

    const labels = Object.keys(gradeCounts).filter(g => gradeCounts[g] > 0);
    const data = labels.map(g => gradeCounts[g]);
    const colors = labels.map(g => CHART_COLORS[g]);

    // If no grades are present, we can show a dummy placeholder chart to maintain aesthetics
    const chartData = hasData ? data : [1];
    const chartLabels = hasData ? labels : ['No Data'];
    const chartColors = hasData ? colors : ['rgba(255, 255, 255, 0.05)'];

    if (gradeChartInstance) {
        // Update existing chart
        gradeChartInstance.data.labels = chartLabels;
        gradeChartInstance.data.datasets[0].data = chartData;
        gradeChartInstance.data.datasets[0].backgroundColor = chartColors;
        gradeChartInstance.data.datasets[0].borderColor = state.theme === 'dark' ? '#1f2937' : '#ffffff';
        gradeChartInstance.update();
    } else {
        // Create new chart
        const ctx = canvas.getContext('2d');
        gradeChartInstance = new Chart(ctx, {
            type: 'doughnut',
            data: {
                labels: chartLabels,
                datasets: [{
                    data: chartData,
                    backgroundColor: chartColors,
                    borderColor: state.theme === 'dark' ? '#1f2937' : '#ffffff',
                    borderWidth: 2
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        position: 'bottom',
                        labels: {
                            color: state.theme === 'dark' ? '#94a3b8' : '#475569',
                            font: {
                                family: 'Plus Jakarta Sans',
                                size: 11,
                                weight: '600'
                            },
                            padding: 10
                        }
                    },
                    tooltip: {
                        enabled: hasData // Disable tooltips if no data
                    }
                },
                cutout: '70%'
            }
        });
    }
}

// ==========================================================================
// ACTIONS & CONTROLS
// ==========================================================================

/**
 * Creates and adds a new semester.
 */
function addSemester() {
    const numSemesters = state.semesters.length;
    const newSemId = `sem-${Date.now()}`;
    const newSemName = `Semester ${numSemesters + 1}`;

    state.semesters.push({
        id: newSemId,
        name: newSemName,
        subjects: []
    });

    state.currentSemesterId = newSemId;
    saveState();
    renderSemesterList();
    renderActiveSemester();
    renderAnalytics();
}

/**
 * Deletes the active semester.
 */
function deleteActiveSemester() {
    if (state.semesters.length <= 1) {
        alert("Cannot delete the only remaining semester! You must keep at least one semester.");
        return;
    }

    if (confirm(`Are you sure you want to delete ${state.semesters.find(s => s.id === state.currentSemesterId).name}? All its subjects will be permanently lost.`)) {
        state.semesters = state.semesters.filter(s => s.id !== state.currentSemesterId);
        
        // Auto-assign remaining semester as active
        state.currentSemesterId = state.semesters[0].id;
        
        // Re-index remaining semester names if they follow the default naming
        state.semesters.forEach((sem, idx) => {
            if (sem.name.startsWith('Semester ')) {
                sem.name = `Semester ${idx + 1}`;
            }
        });

        saveState();
        renderSemesterList();
        renderActiveSemester();
        renderAnalytics();
    }
}

/**
 * Adds a subject to the active semester.
 */
function addSubject(name, credits, grade) {
    const activeSem = state.semesters.find(s => s.id === state.currentSemesterId);
    if (!activeSem) return;

    const newSubject = {
        id: `sub-${Date.now()}`,
        name: name.trim(),
        credits: parseInt(credits),
        grade: grade
    };

    activeSem.subjects.push(newSubject);
    saveState();
    renderActiveSemester();
    renderAnalytics();
}

/**
 * Deletes a subject from the active semester.
 */
function deleteSubject(subjectId) {
    const activeSem = state.semesters.find(s => s.id === state.currentSemesterId);
    if (!activeSem) return;

    activeSem.subjects = activeSem.subjects.filter(s => s.id !== subjectId);
    saveState();
    renderActiveSemester();
    renderAnalytics();
}

/**
 * Resets the entire local storage and application database.
 */
function resetDatabase() {
    if (confirm("Are you sure you want to reset all data? This will delete all semesters, courses, and custom configurations.")) {
        resetToDefaultState();
        applyTheme(state.theme);
        renderSemesterList();
        renderActiveSemester();
        renderAnalytics();
    }
}

/**
 * Applies the selected theme ("dark" or "light") to the HTML document.
 */
function applyTheme(theme) {
    const html = document.documentElement;
    html.setAttribute('data-theme', theme);
    state.theme = theme;
    saveState();

    // Update Toggle Button Text/Icon
    const themeIcon = document.getElementById('themeIcon');
    const themeText = document.getElementById('themeText');
    
    if (theme === 'light') {
        themeIcon.setAttribute('data-lucide', 'sun');
        themeText.textContent = 'Light Mode';
    } else {
        themeIcon.setAttribute('data-lucide', 'moon');
        themeText.textContent = 'Dark Mode';
    }
    
    // Redraw Chart to update borders and labels color
    updateGradeChart();
    lucide.createIcons();
}

/**
 * Generates and downloads the PDF report containing all semesters' results.
 */
function downloadPdfReport() {
    const pdfSection = document.getElementById('pdfSemestersSection');
    pdfSection.innerHTML = '';

    const overallStats = calculateOverallCgpa();
    document.getElementById('pdfCgpa').textContent = overallStats.cgpa.toFixed(2);
    document.getElementById('pdfCredits').textContent = overallStats.credits;
    document.getElementById('pdfPoints').textContent = overallStats.points;

    // Build semesters tables
    state.semesters.forEach(sem => {
        const stats = calculateSemesterSgpa(sem);
        if (sem.subjects.length === 0) return;

        const semDiv = document.createElement('div');
        semDiv.style.marginBottom = '20px';
        
        let subjectsRows = '';
        sem.subjects.forEach(sub => {
            subjectsRows += `
                <tr>
                    <td>${escapeHtml(sub.name)}</td>
                    <td>${sub.credits}</td>
                    <td>${sub.grade}</td>
                    <td>${sub.credits * GRADE_POINTS[sub.grade]}</td>
                </tr>
            `;
        });

        semDiv.innerHTML = `
            <div class="pdf-sem-title">
                <span>${escapeHtml(sem.name)}</span>
                <span>SGPA: ${stats.sgpa.toFixed(2)}</span>
            </div>
            <table class="pdf-table">
                <thead>
                    <tr>
                        <th>Subject Name</th>
                        <th>Credits</th>
                        <th>Grade</th>
                        <th>Grade Points</th>
                    </tr>
                </thead>
                <tbody>
                    ${subjectsRows}
                </tbody>
            </table>
        `;
        pdfSection.appendChild(semDiv);
    });

    if (pdfSection.children.length === 0) {
        alert("Please add at least one subject to generate a PDF report.");
        return;
    }

    // Capture date
    const dateSpan = document.querySelector('.pdf-date');
    if (dateSpan) dateSpan.textContent = new Date().toLocaleDateString(undefined, {
        year: 'numeric', month: 'long', day: 'numeric'
    });

    const element = document.getElementById('pdfReportTemplate').firstElementChild;
    
    // Options for PDF generation
    const opt = {
        margin:       15,
        filename:     'CGPA_Flow_Academic_Report.pdf',
        image:        { type: 'jpeg', quality: 0.98 },
        html2canvas:  { scale: 2 },
        jsPDF:        { unit: 'mm', format: 'a4', orientation: 'portrait' }
    };

    // Run html2pdf
    html2pdf().set(opt).from(element).save();
}

// ==========================================================================
// INITIALIZATION & EVENT LISTENERS
// ==========================================================================

document.addEventListener('DOMContentLoaded', () => {
    // 1. Initial State Loading
    loadState();
    
    // 2. Set Current Date Display
    const dateDisplay = document.getElementById('currentDate');
    if (dateDisplay) {
        dateDisplay.textContent = new Date().toLocaleDateString(undefined, {
            weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
        });
    }

    // 3. Render Dashboard Elements
    applyTheme(state.theme);
    renderSemesterList();
    renderActiveSemester();
    renderAnalytics();

    // 4. Form Submission Handler
    const form = document.getElementById('addSubjectForm');
    form.addEventListener('submit', (e) => {
        e.preventDefault();
        
        const subNameInput = document.getElementById('subjectName');
        const subCreditsInput = document.getElementById('subjectCredits');
        const subGradeSelect = document.getElementById('subjectGrade');
        
        const name = subNameInput.value;
        const credits = subCreditsInput.value;
        const grade = subGradeSelect.value;
        
        if (name && credits && grade) {
            addSubject(name, credits, grade);
            
            // Reset input values
            subNameInput.value = '';
            subCreditsInput.value = '';
            subGradeSelect.selectedIndex = 0;
            
            // Set focus back to first input
            subNameInput.focus();
        } else {
            alert('Please fill out all fields before submitting.');
        }
    });

    // 5. Setup Action Buttons
    document.getElementById('addSemesterBtn').addEventListener('click', addSemester);
    document.getElementById('deleteSemesterBtn').addEventListener('click', deleteActiveSemester);
    document.getElementById('resetAllBtn').addEventListener('click', resetDatabase);
    document.getElementById('downloadPdfBtn').addEventListener('click', downloadPdfReport);
    
    // Theme Toggle Handler
    document.getElementById('themeToggleBtn').addEventListener('click', () => {
        const nextTheme = state.theme === 'dark' ? 'light' : 'dark';
        applyTheme(nextTheme);
    });

    // 6. Mobile Side Menu Toggle Handlers
    const sidebar = document.getElementById('sidebar');
    const mobileToggle = document.getElementById('mobileToggleBtn');
    const mobileClose = document.getElementById('mobileCloseBtn');

    if (mobileToggle && sidebar) {
        mobileToggle.addEventListener('click', () => {
            sidebar.classList.add('open');
        });
    }

    if (mobileClose && sidebar) {
        mobileClose.addEventListener('click', () => {
            sidebar.classList.remove('open');
        });
    }

    // Close mobile menu if clicked outside
    document.addEventListener('click', (e) => {
        if (window.innerWidth <= 768 && sidebar && sidebar.classList.contains('open')) {
            if (!sidebar.contains(e.target) && !mobileToggle.contains(e.target)) {
                sidebar.classList.remove('open');
            }
        }
    });

    // Handle Window Resize to close sidebar if switching to desktop
    window.addEventListener('resize', () => {
        if (window.innerWidth > 768 && sidebar && sidebar.classList.contains('open')) {
            sidebar.classList.remove('open');
        }
    });
});
