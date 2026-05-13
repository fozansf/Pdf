const { PDFDocument, rgb } = PDFLib;

let pdfDoc = null; // pdf-lib document
let pdfjsDoc = null; // pdf.js document
let pageNum = 1;
let pageRendering = false;
let pageNumPending = null;
let scale = 1.5;
let canvas = document.getElementById('pdf-render');
let ctx = canvas.getContext('2d');
let currentPdfBytes = null; // Keep track of the current PDF ArrayBuffer

// UI Elements
const fileUpload = document.getElementById('file-upload');
const downloadBtn = document.getElementById('download-btn');
const prevPageBtn = document.getElementById('prev-page');
const nextPageBtn = document.getElementById('next-page');
const pageNumSpan = document.getElementById('page-num');
const pageCountSpan = document.getElementById('page-count');
const deletePageBtn = document.getElementById('delete-page-btn');
const addTextBtn = document.getElementById('add-text-btn');
const textInput = document.getElementById('text-input');
const pdfContainer = document.getElementById('pdf-container');

let isAddTextMode = false;

// Event Listeners
fileUpload.addEventListener('change', handleFileUpload);
prevPageBtn.addEventListener('click', onPrevPage);
nextPageBtn.addEventListener('click', onNextPage);
deletePageBtn.addEventListener('click', deleteCurrentPage);
addTextBtn.addEventListener('click', toggleAddTextMode);
downloadBtn.addEventListener('click', downloadPdf);
canvas.addEventListener('click', handleCanvasClick);

async function handleFileUpload(e) {
    const file = e.target.files[0];
    if (file && file.type === 'application/pdf') {
        const arrayBuffer = await file.arrayBuffer();
        currentPdfBytes = new Uint8Array(arrayBuffer);
        await loadPdf();
    }
}

async function loadPdf() {
    try {
        // Load into pdf-lib
        pdfDoc = await PDFDocument.load(currentPdfBytes);

        // Load into pdf.js
        const loadingTask = pdfjsLib.getDocument({ data: currentPdfBytes });
        pdfjsDoc = await loadingTask.promise;

        // Update UI
        pageCountSpan.textContent = pdfjsDoc.numPages;
        pageNum = 1;

        enableControls();
        renderPage(pageNum);
    } catch (err) {
        console.error('Error loading PDF:', err);
        alert('Failed to load PDF.');
    }
}

async function reloadPdf() {
    try {
        // Save pdf-lib doc to bytes
        currentPdfBytes = await pdfDoc.save();

        // Reload into pdf.js
        const loadingTask = pdfjsLib.getDocument({ data: currentPdfBytes });
        pdfjsDoc = await loadingTask.promise;

        pageCountSpan.textContent = pdfjsDoc.numPages;
        if (pageNum > pdfjsDoc.numPages) {
            pageNum = pdfjsDoc.numPages;
        }
        if (pageNum === 0 && pdfjsDoc.numPages > 0) {
            pageNum = 1;
        }

        if (pdfjsDoc.numPages === 0) {
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            pageNumSpan.textContent = 0;
            disableControls();
            return;
        }

        renderPage(pageNum);
    } catch (err) {
        console.error('Error reloading PDF:', err);
    }
}

function enableControls() {
    downloadBtn.disabled = false;
    deletePageBtn.disabled = false;
    addTextBtn.disabled = false;
    updatePaginationButtons();
}

function disableControls() {
    downloadBtn.disabled = true;
    deletePageBtn.disabled = true;
    addTextBtn.disabled = true;
    prevPageBtn.disabled = true;
    nextPageBtn.disabled = true;
}

function updatePaginationButtons() {
    prevPageBtn.disabled = pageNum <= 1;
    nextPageBtn.disabled = pageNum >= pdfjsDoc.numPages;
}

function renderPage(num) {
    if (!pdfjsDoc || pdfjsDoc.numPages === 0) return;

    pageRendering = true;

    pdfjsDoc.getPage(num).then(function(page) {
        const viewport = page.getViewport({ scale: scale });
        canvas.height = viewport.height;
        canvas.width = viewport.width;

        const renderContext = {
            canvasContext: ctx,
            viewport: viewport
        };

        const renderTask = page.render(renderContext);

        renderTask.promise.then(function() {
            pageRendering = false;
            if (pageNumPending !== null) {
                renderPage(pageNumPending);
                pageNumPending = null;
            }
        });
    });

    pageNumSpan.textContent = num;
    updatePaginationButtons();
}

function queueRenderPage(num) {
    if (pageRendering) {
        pageNumPending = num;
    } else {
        renderPage(num);
    }
}

function onPrevPage() {
    if (pageNum <= 1) {
        return;
    }
    pageNum--;
    queueRenderPage(pageNum);
}

function onNextPage() {
    if (pageNum >= pdfjsDoc.numPages) {
        return;
    }
    pageNum++;
    queueRenderPage(pageNum);
}

async function deleteCurrentPage() {
    if (!pdfDoc || pdfDoc.getPageCount() === 0) return;

    pdfDoc.removePage(pageNum - 1);
    await reloadPdf();
}

function toggleAddTextMode() {
    isAddTextMode = !isAddTextMode;
    if (isAddTextMode) {
        addTextBtn.textContent = 'Cancel Add Text';
        pdfContainer.classList.add('text-mode');
    } else {
        addTextBtn.textContent = 'Add Text Mode';
        pdfContainer.classList.remove('text-mode');
    }
}

async function handleCanvasClick(e) {
    if (!isAddTextMode || !pdfDoc) return;

    const textToAdd = textInput.value;
    if (!textToAdd) {
        alert('Please enter text to add in the input field.');
        return;
    }

    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    const page = await pdfjsDoc.getPage(pageNum);
    const viewport = page.getViewport({ scale: scale });

    // Transform coordinates from canvas to PDF page coordinates
    const [pdfX, pdfY] = viewport.convertToPdfPoint(x, y);

    const pages = pdfDoc.getPages();
    const currentPage = pages[pageNum - 1];

    currentPage.drawText(textToAdd, {
        x: pdfX,
        y: pdfY,
        size: 14,
        color: rgb(0, 0, 0),
    });

    textInput.value = '';
    toggleAddTextMode();
    await reloadPdf();
}

function downloadPdf() {
    if (!currentPdfBytes) return;

    const blob = new Blob([currentPdfBytes], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'edited_document.pdf';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}
