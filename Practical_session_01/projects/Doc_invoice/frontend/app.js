// ============================================================
// KnowGrid AI - FRONTEND APPLICATION
// ============================================================


// ============================================================
// GLOBAL STATE
// ============================================================

let selectedFile = null;

let currentSessionId = null;


// ============================================================
// ELEMENTS
// ============================================================

const fileInput =
    document.getElementById(
        "fileInput"
    );


const chooseFileBtn =
    document.getElementById(
        "chooseFileBtn"
    );


const dropZone =
    document.getElementById(
        "dropZone"
    );


const selectedFileBox =
    document.getElementById(
        "selectedFile"
    );


const fileName =
    document.getElementById(
        "fileName"
    );


const fileSize =
    document.getElementById(
        "fileSize"
    );


const removeFileBtn =
    document.getElementById(
        "removeFileBtn"
    );


const imagePreview =
    document.getElementById(
        "imagePreview"
    );


const previewContainer =
    document.getElementById(
        "previewContainer"
    );


const processBtn =
    document.getElementById(
        "processBtn"
    );


const processingProgress =
    document.getElementById(
        "processingProgress"
    );


const processingPercentage =
    document.getElementById(
        "processingPercentage"
    );


const processingMessage =
    document.getElementById(
        "processingMessage"
    );


const statusDot =
    document.getElementById(
        "statusDot"
    );


const resultsSection =
    document.getElementById(
        "resultsSection"
    );


const fieldsContainer =
    document.getElementById(
        "fieldsContainer"
    );


const jsonOutput =
    document.getElementById(
        "jsonOutput"
    );


const ocrSection =
    document.getElementById(
        "ocrSection"
    );


const ocrText =
    document.getElementById(
        "ocrText"
    );


const chatInput =
    document.getElementById(
        "chatInput"
    );


const sendChatBtn =
    document.getElementById(
        "sendChatBtn"
    );


const chatMessages =
    document.getElementById(
        "chatMessages"
    );


const copyJsonBtn =
    document.getElementById(
        "copyJsonBtn"
    );


const toast =
    document.getElementById(
        "toast"
    );


const toastMessage =
    document.getElementById(
        "toastMessage"
    );


// ============================================================
// PROCESSING STAGES
// ============================================================

const stages = [

    "upload",

    "preprocessing",

    "ocr",

    "text_extraction",

    "ai_extraction",

    "json",

    "complete",

];


// ============================================================
// FILE PICKER
// ============================================================

chooseFileBtn.addEventListener(
    "click",
    () => {

        fileInput.click();

    }
);


fileInput.addEventListener(
    "change",
    (event) => {

        const file =
            event.target.files[0];

        if (file) {

            handleSelectedFile(
                file
            );
        }

    }
);


// ============================================================
// DRAG & DROP
// ============================================================

dropZone.addEventListener(
    "dragover",
    (event) => {

        event.preventDefault();

        dropZone.classList.add(
            "dragover"
        );

    }
);


dropZone.addEventListener(
    "dragleave",
    () => {

        dropZone.classList.remove(
            "dragover"
        );

    }
);


dropZone.addEventListener(
    "drop",
    (event) => {

        event.preventDefault();

        dropZone.classList.remove(
            "dragover"
        );


        const file =
            event.dataTransfer.files[0];


        if (file) {

            handleSelectedFile(
                file
            );
        }

    }
);


// ============================================================
// HANDLE FILE
// ============================================================

function handleSelectedFile(file) {

    const allowedTypes = [

        "image/png",

        "image/jpeg",

        "image/jpg",

        "image/bmp",

        "image/tiff",

        "image/webp",

    ];


    if (
        !allowedTypes.includes(
            file.type
        )
    ) {

        showToast(
            "Please upload a supported image file."
        );

        return;
    }


    selectedFile = file;


    fileName.textContent =
        file.name;


    fileSize.textContent =
        formatFileSize(
            file.size
        );


    selectedFileBox.classList.remove(
        "hidden"
    );


    processBtn.classList.remove(
        "hidden"
    );


    // --------------------------------------------------------
    // Image Preview
    // --------------------------------------------------------

    const reader =
        new FileReader();


    reader.onload =
        function(event) {

            imagePreview.src =
                event.target.result;

            previewContainer.classList.remove(
                "hidden"
            );

        };


    reader.readAsDataURL(
        file
    );


    resetProcessingUI();

    resetResults();

}


// ============================================================
// FORMAT FILE SIZE
// ============================================================

function formatFileSize(bytes) {

    if (bytes === 0) {

        return "0 Bytes";
    }


    const units = [

        "Bytes",

        "KB",

        "MB",

        "GB",

    ];


    const i = Math.floor(
        Math.log(bytes) /
        Math.log(1024)
    );


    return (
        parseFloat(
            (
                bytes /
                Math.pow(1024, i)
            ).toFixed(2)
        )
        +
        " "
        +
        units[i]
    );
}


// ============================================================
// REMOVE FILE
// ============================================================

removeFileBtn.addEventListener(
    "click",
    resetFile
);


function resetFile() {

    selectedFile = null;

    currentSessionId = null;

    fileInput.value = "";

    selectedFileBox.classList.add(
        "hidden"
    );

    previewContainer.classList.add(
        "hidden"
    );

    processBtn.classList.add(
        "hidden"
    );

    resetProcessingUI();

    resetResults();

    disableChat();
}


// ============================================================
// PROCESS BUTTON
// ============================================================

processBtn.addEventListener(
    "click",
    async () => {

        if (!selectedFile) {

            showToast(
                "Please select a document first."
            );

            return;
        }


        await processDocument(
            selectedFile
        );

    }
);


// ============================================================
// PROCESS DOCUMENT
// ============================================================

async function processDocument(
    file
) {

    resetProcessingUI();

    resetResults();

    disableChat();


    setStage(
        "upload",
        "active"
    );


    processingMessage.textContent =
        "Uploading document...";


    processBtn.disabled = true;

    processBtn.textContent =
        "Processing...";


    try {

        const formData =
            new FormData();
        formData.append("ocr_provider", document.getElementById("ocrProvider").value);


        formData.append(
            "file",
            file
        );


        // ----------------------------------------------------
        // SEND FILE
        // ----------------------------------------------------

        const response =
            await fetch(
                "/api/process",
                {

                    method: "POST",

                    body: formData,

                }
            );


        const data =
            await response.json();


        if (!response.ok) {

            throw new Error(
                data.detail ||
                "Document upload failed."
            );
        }


        const jobId =
            data.job_id;


        console.log(
            "Processing job:",
            jobId
        );


        // ----------------------------------------------------
        // MONITOR JOB
        // ----------------------------------------------------

        await monitorProcessing(
            jobId
        );


    } catch (error) {

        console.error(
            error
        );


        showToast(
            error.message
        );


        processingMessage.textContent =
            "Processing failed.";


        statusDot.classList.remove(
            "active"
        );


    } finally {

        processBtn.disabled = false;

        processBtn.innerHTML =
            "<span>✦</span> Process with AI";
    }
}


// ============================================================
// MONITOR PROCESSING
// ============================================================

async function monitorProcessing(
    jobId
) {

    return new Promise(
        (resolve, reject) => {


            const interval =
                setInterval(
                    async () => {

                        try {

                            const response =
                                await fetch(
                                    `/api/status/${jobId}`
                                );


                            const data =
                                await response.json();


                            if (!response.ok) {

                                clearInterval(
                                    interval
                                );


                                reject(
                                    new Error(
                                        data.detail ||
                                        "Unable to check processing status."
                                    )
                                );


                                return;
                            }


                            // ------------------------------------------------
                            // UPDATE UI
                            // ------------------------------------------------

                            updateProcessingUI(
                                data
                            );


                            // ------------------------------------------------
                            // COMPLETE
                            // ------------------------------------------------

                            if (
                                data.status ===
                                "completed"
                            ) {

                                clearInterval(
                                    interval
                                );


                                const result =
                                    data.result;


                                currentSessionId =
                                    result.session_id;


                                renderStructuredData(
                                    result.structured_data
                                );


                                renderOCRText(
                                    result.document_text
                                );


                                enableChat();


                                resolve(
                                    result
                                );


                                return;
                            }


                            // ------------------------------------------------
                            // ERROR
                            // ------------------------------------------------

                            if (
                                data.status ===
                                "error"
                            ) {

                                clearInterval(
                                    interval
                                );


                                reject(
                                    new Error(
                                        data.error ||
                                        "Document processing failed."
                                    )
                                );

                            }


                        } catch (error) {

                            clearInterval(
                                interval
                            );


                            reject(
                                error
                            );
                        }

                    },

                    500
                );

        }
    );
}


// ============================================================
// UPDATE PROCESSING UI
// ============================================================

function updateProcessingUI(
    data
) {

    const progress =
        data.progress || 0;


    const currentStage =
        data.stage;


    // --------------------------------------------------------
    // Progress Bar
    // --------------------------------------------------------

    processingProgress.style.width =
        `${progress}%`;


    processingPercentage.textContent =
        `${progress}%`;


    processingMessage.textContent =
        data.message ||
        "Processing...";


    // --------------------------------------------------------
    // Status Dot
    // --------------------------------------------------------

    statusDot.classList.remove(
        "active",
        "complete"
    );


    if (
        data.status ===
        "completed"
    ) {

        statusDot.classList.add(
            "complete"
        );

    } else {

        statusDot.classList.add(
            "active"
        );
    }


    // --------------------------------------------------------
    // Stage States
    // --------------------------------------------------------

    stages.forEach(
        (stage) => {

            const element =
                document.querySelector(
                    `[data-stage="${stage}"]`
                );


            if (!element) {

                return;
            }


            const currentIndex =
                stages.indexOf(
                    currentStage
                );


            const stageIndex =
                stages.indexOf(
                    stage
                );


            element.classList.remove(
                "active",
                "completed"
            );


            if (
                stageIndex <
                currentIndex
            ) {

                element.classList.add(
                    "completed"
                );

            }


            else if (
                stageIndex ===
                currentIndex
            ) {

                element.classList.add(
                    "active"
                );
            }

        }
    );


    // --------------------------------------------------------
    // All complete
    // --------------------------------------------------------

    if (
        data.status ===
        "completed"
    ) {

        stages.forEach(
            (stage) => {

                const element =
                    document.querySelector(
                        `[data-stage="${stage}"]`
                    );


                if (element) {

                    element.classList.remove(
                        "active"
                    );

                    element.classList.add(
                        "completed"
                    );
                }

            }
        );
    }


    // Scroll processing into view

    document
        .getElementById("processing")
        .scrollIntoView({
            behavior: "smooth",
            block: "nearest",
        });
}


// ============================================================
// SET STAGE
// ============================================================

function setStage(
    stage,
    state
) {

    const element =
        document.querySelector(
            `[data-stage="${stage}"]`
        );


    if (!element) {

        return;
    }


    element.classList.remove(
        "active",
        "completed"
    );


    element.classList.add(
        state
    );
}


// ============================================================
// RESET PROCESSING
// ============================================================

function resetProcessingUI() {

    processingProgress.style.width =
        "0%";


    processingPercentage.textContent =
        "0%";


    processingMessage.textContent =
        "Waiting for document...";


    statusDot.classList.remove(
        "active",
        "complete"
    );


    stages.forEach(
        (stage) => {

            const element =
                document.querySelector(
                    `[data-stage="${stage}"]`
                );


            if (element) {

                element.classList.remove(
                    "active",
                    "completed"
                );
            }

        }
    );
}


// ============================================================
// RENDER STRUCTURED DATA
// ============================================================

function renderStructuredData(
    data
) {

    resultsSection.classList.remove(
        "hidden"
    );


    fieldsContainer.innerHTML =
        "";


    // --------------------------------------------------------
    // Flatten useful fields
    // --------------------------------------------------------

    const fields = [];


    Object.entries(
        data
    ).forEach(
        ([key, value]) => {

            if (
                key === "entities" ||
                key === "items" ||
                key === "dates" ||
                key === "amounts" ||
                key === "other_important_information"
            ) {

                return;
            }


            fields.push({
                key,
                value,
            });

        }
    );


    // --------------------------------------------------------
    // Render fields
    // --------------------------------------------------------

    fields.forEach(
        ({
            key,
            value
        }) => {

            const field =
                document.createElement(
                    "div"
                );


            field.className =
                "field";


            const label =
                document.createElement(
                    "div"
                );


            label.className =
                "field-label";


            label.textContent =
                formatLabel(
                    key
                );


            const valueElement =
                document.createElement(
                    "div"
                );


            valueElement.className =
                "field-value";


            valueElement.textContent =
                formatValue(
                    value
                );


            field.appendChild(
                label
            );


            field.appendChild(
                valueElement
            );


            fieldsContainer.appendChild(
                field
            );

        }
    );


    // --------------------------------------------------------
    // Complex fields
    // --------------------------------------------------------

    const complexKeys = [

        "entities",

        "items",

        "dates",

        "amounts",

        "other_important_information",

    ];


    complexKeys.forEach(
        (key) => {

            if (
                data[key] === undefined
            ) {

                return;
            }


            const field =
                document.createElement(
                    "div"
                );


            field.className =
                "field full";


            const label =
                document.createElement(
                    "div"
                );


            label.className =
                "field-label";


            label.textContent =
                formatLabel(
                    key
                );


            const valueElement =
                document.createElement(
                    "div"
                );


            valueElement.className =
                "field-value";


            appendStructuredValue(
                valueElement,
                data[key]
            );


            field.appendChild(
                label
            );


            field.appendChild(
                valueElement
            );


            fieldsContainer.appendChild(
                field
            );

        }
    );


    // --------------------------------------------------------
    // JSON
    // --------------------------------------------------------

    jsonOutput.textContent =
        JSON.stringify(
            data,
            null,
            4
        );


    // Scroll to results

    resultsSection.scrollIntoView({
        behavior: "smooth",
        block: "start",
    });
}


// ============================================================
// FORMAT LABEL
// ============================================================

function formatLabel(
    key
) {

    return key

        .replace(
            /_/g,
            " "
        )

        .replace(
            /\b\w/g,
            char =>
                char.toUpperCase()
        );
}


// ============================================================
// FORMAT VALUE
// ============================================================

function formatValue(
    value
) {

    if (
        value === null ||
        value === undefined
    ) {

        return "Not available";
    }


    if (
        typeof value === "object"
    ) {

        return JSON.stringify(
            value,
            null,
            2
        );
    }


    return String(
        value
    );
}


// ============================================================
// STRUCTURED VALUE RENDERING
// ============================================================

function appendStructuredValue(
    container,
    value
) {

    if (
        value &&
        typeof value === "object" &&
        !Array.isArray(value)
    ) {

        appendEntityCards(
            container,
            value
        );

        return;
    }

    if (!Array.isArray(value)) {

        container.textContent =
            formatValue(value);

        return;
    }


    if (!value.length) {

        container.textContent =
            "No information available";

        return;
    }


    const rows = value.filter(
        item => item && typeof item === "object" && !Array.isArray(item)
    );


    if (!rows.length) {

        container.textContent =
            value.map(formatValue).join(", ");

        return;
    }


    const columns = [
        ...new Set(
            rows.flatMap(
                row => Object.keys(row)
            )
        ),
    ];


    const table = document.createElement("table");
    table.className = "structured-table";

    const header = document.createElement("thead");
    const headerRow = document.createElement("tr");

    columns.forEach(
        column => {
            const cell = document.createElement("th");
            cell.textContent = formatLabel(column);
            headerRow.appendChild(cell);
        }
    );

    header.appendChild(headerRow);
    table.appendChild(header);

    const body = document.createElement("tbody");

    rows.forEach(
        row => {
            const tableRow = document.createElement("tr");

            columns.forEach(
                column => {
                    const cell = document.createElement("td");
                    cell.textContent = formatValue(row[column]);
                    tableRow.appendChild(cell);
                }
            );

            body.appendChild(tableRow);
        }
    );

    table.appendChild(body);
    container.appendChild(table);
}


function appendEntityCards(
    container,
    entities
) {

    const entityGrid = document.createElement("div");
    entityGrid.className = "entity-grid";

    Object.entries(entities).forEach(
        ([role, details]) => {

            const card = document.createElement("div");
            card.className = "entity-card";

            const heading = document.createElement("div");
            heading.className = "entity-role";
            heading.textContent = formatLabel(role);
            card.appendChild(heading);

            const content = document.createElement("div");
            content.className = "entity-detail-value";
            appendStructuredValue(content, details);
            card.appendChild(content);

            entityGrid.appendChild(card);
        }
    );

    container.appendChild(entityGrid);
}


// ============================================================
// OCR TEXT
// ============================================================

function renderOCRText(
    text
) {

    if (!text) {

        return;
    }


    ocrText.textContent =
        text;


    ocrSection.classList.remove(
        "hidden"
    );


    ocrSection.open =
        false;
}


// ============================================================
// RESET RESULTS
// ============================================================

function resetResults() {

    resultsSection.classList.add(
        "hidden"
    );


    ocrSection.classList.add(
        "hidden"
    );


    fieldsContainer.innerHTML =
        "";


    jsonOutput.textContent =
        "Waiting for document...";


    ocrText.textContent =
        "";
}


// ============================================================
// ENABLE CHAT
// ============================================================

function enableChat(
    showWelcome = true
) {

    chatInput.disabled =
        false;


    sendChatBtn.disabled =
        false;


    chatInput.placeholder =
        "Ask something about this document...";


    if (showWelcome) {
        addAIMessage(
            "Your document has been processed. Ask me anything about it."
        );
    }
}


function restoreChatHistory(
    history
) {

    chatMessages.innerHTML =
        "";


    if (!history || !history.length) {
        return;
    }


    history.forEach(
        (message) => {

            addUserMessage(
                message.question
            );

            addAIMessage(
                message.answer
            );
        }
    );
}


async function restoreLatestSession() {

    try {
        const response = await fetch("/api/session/latest");

        if (!response.ok) {
            return;
        }

        const session = await response.json();
        currentSessionId = session.session_id;

        fileName.textContent =
            session.filename || "Saved document";

        fileSize.textContent =
            session.file_size
                ? formatFileSize(session.file_size)
                : "Saved document";

        selectedFileBox.classList.remove(
            "hidden"
        );

        previewContainer.classList.remove(
            "hidden"
        );

        imagePreview.src =
            `/api/session/${encodeURIComponent(session.session_id)}/image`;

        imagePreview.onerror =
            () => previewContainer.classList.add("hidden");

        renderStructuredData(session.structured_data);
        renderOCRText(session.document_text);
        restoreChatHistory(session.chat_history);
        enableChat(!session.chat_history || !session.chat_history.length);

        processingProgress.style.width = "100%";
        processingPercentage.textContent = "100%";
        processingMessage.textContent = "Saved document restored.";
        statusDot.classList.add("complete");
    } catch (error) {
        console.debug("No saved document session to restore.");
    }
}


// ============================================================
// DISABLE CHAT
// ============================================================

function disableChat() {

    chatInput.disabled =
        true;


    sendChatBtn.disabled =
        true;
}


restoreLatestSession();


// ============================================================
// SEND CHAT
// ============================================================

sendChatBtn.addEventListener(
    "click",
    sendChatMessage
);


chatInput.addEventListener(
    "keydown",
    (event) => {

        if (
            event.key ===
            "Enter"
        ) {

            sendChatMessage();
        }

    }
);


// ============================================================
// SEND CHAT MESSAGE
// ============================================================

async function sendChatMessage() {

    const question =
        chatInput.value.trim();


    if (!question) {

        return;
    }


    if (!currentSessionId) {

        showToast(
            "Please process a document first."
        );

        return;
    }


    addUserMessage(
        question
    );


    chatInput.value =
        "";


    sendChatBtn.disabled =
        true;


    chatInput.disabled =
        true;


    const thinkingMessage =
        addAIMessage(
            "Thinking..."
        );


    try {

        const response =
            await fetch(
                "/api/chat",
                {

                    method: "POST",

                    headers: {

                        "Content-Type":
                            "application/json",

                    },

                    body:
                        JSON.stringify({

                            session_id:
                                currentSessionId,

                            question:
                                question,

                        }),

                }
            );


        const data =
            await response.json();


        if (!response.ok) {

            throw new Error(
                data.detail ||
                "Chat request failed."
            );
        }


        thinkingMessage.remove();


        addAIMessage(
            data.answer
        );


    } catch (error) {

        thinkingMessage.remove();


        addAIMessage(
            "Sorry, I could not process that question."
        );


        showToast(
            error.message
        );


    } finally {

        sendChatBtn.disabled =
            false;


        chatInput.disabled =
            false;


        chatInput.focus();
    }
}


// ============================================================
// ADD USER MESSAGE
// ============================================================

function addUserMessage(
    message
) {

    addMessage(
        message,
        "user"
    );
}


// ============================================================
// ADD AI MESSAGE
// ============================================================

function addAIMessage(
    message
) {

    return addMessage(
        message,
        "ai"
    );
}


// ============================================================
// ADD MESSAGE
// ============================================================

function addMessage(
    message,
    type
) {

    const empty =
        chatMessages.querySelector(
            ".empty-chat"
        );


    if (empty) {

        empty.remove();
    }


    const wrapper =
        document.createElement(
            "div"
        );


    wrapper.className =
        `message ${type}`;


    const content =
        document.createElement(
            "div"
        );


    content.className =
        "message-content";


    if (type === "ai") {
        content.innerHTML =
            renderMarkdown(
                message
            );
    } else {
        content.textContent =
            message;
    }


    wrapper.appendChild(
        content
    );


    chatMessages.appendChild(
        wrapper
    );


    chatMessages.scrollTop =
        chatMessages.scrollHeight;


    return wrapper;
}


// ============================================================
// SAFE CHAT MARKDOWN
// ============================================================

function escapeHtml(
    value
) {

    return String(value)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/\"/g, "&quot;")
        .replace(/'/g, "&#039;");
}


function renderInlineMarkdown(
    value
) {

    return escapeHtml(value)
        .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
        .replace(/__(.+?)__/g, "<strong>$1</strong>")
        .replace(/\*([^*\n]+)\*/g, "<em>$1</em>")
        .replace(/_([^_\n]+)_/g, "<em>$1</em>")
        .replace(/`([^`\n]+)`/g, "<code>$1</code>");
}


function renderMarkdown(
    markdown
) {

    const lines = String(markdown || "").split("\n");
    const output = [];
    let listItems = [];

    const closeList = () => {
        if (listItems.length) {
            output.push(
                `<ul>${listItems.join("")}</ul>`
            );
            listItems = [];
        }
    };

    lines.forEach(
        line => {
            const trimmed = line.trim();

            if (!trimmed) {
                closeList();
                return;
            }

            const heading = trimmed.match(/^#{1,6}\s+(.+)$/);
            const bullet = trimmed.match(/^[-*]\s+(.+)$/);

            if (heading) {
                closeList();
                output.push(
                    `<h4>${renderInlineMarkdown(heading[1])}</h4>`
                );
            } else if (bullet) {
                listItems.push(
                    `<li>${renderInlineMarkdown(bullet[1])}</li>`
                );
            } else {
                closeList();
                output.push(
                    `<p>${renderInlineMarkdown(trimmed)}</p>`
                );
            }
        }
    );

    closeList();

    return output.join("");
}


// ============================================================
// SUGGESTED QUESTIONS
// ============================================================

document
    .querySelectorAll(
        ".suggestion"
    )
    .forEach(
        (button) => {

            button.addEventListener(
                "click",
                () => {

                    const question =
                        button.dataset.question;


                    chatInput.value =
                        question;


                    if (
                        !chatInput.disabled
                    ) {

                        sendChatMessage();
                    }

                }
            );

        }
    );


// ============================================================
// COPY JSON
// ============================================================

copyJsonBtn.addEventListener(
    "click",
    async () => {

        try {

            await navigator.clipboard.writeText(
                jsonOutput.textContent
            );


            showToast(
                "JSON copied to clipboard."
            );


        } catch (error) {

            showToast(
                "Could not copy JSON."
            );
        }

    }
);


// ============================================================
// TOAST
// ============================================================

function showToast(
    message
) {

    toastMessage.textContent =
        message;


    toast.classList.remove(
        "hidden"
    );


    setTimeout(
        () => {

            toast.classList.add(
                "hidden"
            );

        },
        3500
    );
}


// ============================================================
// INITIAL STATE
// ============================================================

resetProcessingUI();

disableChat();