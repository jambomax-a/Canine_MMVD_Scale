const KEYPOINTS = [
    { id: "t4_front", name: "T4前縁 (起点)", group: "REF", desc: "第4胸椎(T4)の頭側の縁をクリック。" },
    { id: "spine_axis", name: "背骨の軸 (方向)", group: "REF", desc: "背骨の走行に沿って、尾側（後ろ）の方向をどこか1点クリックしてください。" },
    { id: "carina", name: "気管分岐部下縁 (Carina)", group: "VHS", desc: "気管分岐部の下側の角（VHS長軸起点）。" },
    { id: "apex", name: "心尖部最遠点 (Apex)", group: "VHS", desc: "心臓の先端をクリック（VHS長軸終点）。" },
    { id: "vhs_s_cvc_ventral", name: "VHS短軸起点 (CVC腹側縁)", group: "VHS", desc: "CVCの【下縁】と心臓尾側が交わる点。" },
    { id: "vhs_s_cranial", name: "VHS短軸終点 (Cranial)", group: "VHS", desc: "心臓頭側の影の縁（長軸に垂直な幅）。" },
    { id: "vlas_cvc_dorsal", name: "VLAS終点 (CVC背側縁)", group: "VLAS", desc: "CVCの【上縁】と左房後縁が交わる点。" },
    { id: "la_dorsal_top", name: "左房背側ドーム頂点", group: "M-VLAS", desc: "左心房の真上の最も高い点。" }
];

let currentStep = 0;
let points = {};
let mousePos = { x: 0, y: 0 };
let img = new Image();
let currentFileName = ""; // 追記：画像名を保持

const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');
const pointList = document.getElementById('point-list');
const guideOverlay = document.getElementById('guide-overlay');
const statusText = document.getElementById('status');
const imageInput = document.getElementById('image-input');

let isImageLoaded = false;

// 初期化: リスト生成
function initList() {
    pointList.innerHTML = '';
    let currentGroup = "";
    KEYPOINTS.forEach((kp, index) => {
        if (kp.group !== currentGroup) {
            currentGroup = kp.group;
            const header = document.createElement('div');
            header.className = 'group-header';
            header.innerText = currentGroup === "REF" ? "1. 基準設定" :
                currentGroup === "VHS" ? "2. VHS測定" :
                    currentGroup === "VLAS" ? "3. VLAS測定" : "4. M-VLAS測定";
            pointList.appendChild(header);
        }
        const li = document.createElement('li');
        li.className = 'point-item' + (index === 0 ? ' active' : '');
        li.id = `item-${kp.id}`;
        li.setAttribute('data-group', kp.group);
        li.innerHTML = `<span>${kp.name}</span><span class="coord">-</span>`;
        pointList.appendChild(li);
    });
}

// 画像読み込み
img.onload = function () {
    canvas.width = img.width;
    canvas.height = img.height;
    isImageLoaded = true;
    reset(); // 画像が変わったら状態をリセット
    statusText.innerText = "画像準備完了";
    updateStep();
};

img.onerror = function () {
    statusText.innerText = "エラー: 画像の読み込みに失敗しました";
    guideOverlay.innerText = "有効な画像ファイルを選択してください";
};

// ファイル選択イベント
imageInput.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (file) {
        currentFileName = file.name; // ファイル名を記憶
        const reader = new FileReader();
        reader.onload = (event) => {
            img.src = event.target.result;
        };
        reader.readAsDataURL(file);
    }
});

function draw() {
    if (!isImageLoaded) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0);

    // グリッド描画 (10%刻み)
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 10; i++) {
        ctx.beginPath();
        ctx.moveTo(0, canvas.height * i / 10);
        ctx.lineTo(canvas.width, canvas.height * i / 10);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(canvas.width * i / 10, 0);
        ctx.lineTo(canvas.width * i / 10, canvas.height);
        ctx.stroke();
    }

    const pts = points;

    // --- 1. Heart Annotations & Guides ---
    if (pts.carina && pts.apex) {
        drawLine(pts.carina, pts.apex, '#ef4444', 3);
        const dx = pts.apex.x - pts.carina.x;
        const dy = pts.apex.y - pts.carina.y;
        const len = Math.sqrt(dx * dx + dy * dy);
        const vx = -dy / len;
        const vy = dx / len;

        if (pts.vhs_s_cvc_ventral) {
            if (KEYPOINTS[currentStep] && KEYPOINTS[currentStep].id === 'vhs_s_cranial') {
                const scx = mousePos.x - pts.vhs_s_cvc_ventral.x;
                const scy = mousePos.y - pts.vhs_s_cvc_ventral.y;
                const d = scx * vx + scy * vy;
                ctx.save();
                ctx.strokeStyle = 'rgba(239, 68, 68, 0.4)';
                ctx.setLineDash([2, 4]);
                ctx.beginPath();
                ctx.moveTo(pts.vhs_s_cvc_ventral.x - vx * 2000, pts.vhs_s_cvc_ventral.y - vy * 2000);
                ctx.lineTo(pts.vhs_s_cvc_ventral.x + vx * 2000, pts.vhs_s_cvc_ventral.y + vy * 2000);
                ctx.stroke();
                ctx.beginPath();
                ctx.arc(pts.vhs_s_cvc_ventral.x + vx * d, pts.vhs_s_cvc_ventral.y + vy * d, 4, 0, Math.PI * 2);
                ctx.fill();
                ctx.restore();
            }
            if (pts.vhs_s_cranial) {
                const scx = pts.vhs_s_cranial.x - pts.vhs_s_cvc_ventral.x;
                const scy = pts.vhs_s_cranial.y - pts.vhs_s_cvc_ventral.y;
                const distS = scx * vx + scy * vy;
                drawLine(pts.vhs_s_cvc_ventral, { x: pts.vhs_s_cvc_ventral.x + vx * distS, y: pts.vhs_s_cvc_ventral.y + vy * distS }, '#ef4444', 3);
            }
        }
    }

    if (pts.carina && pts.vlas_cvc_dorsal) {
        drawLine(pts.carina, pts.vlas_cvc_dorsal, '#eab308', 3);
        if (KEYPOINTS[currentStep] && KEYPOINTS[currentStep].id === 'la_dorsal_top') {
            const pM_preview = getPerpendicularPoint(pts.carina, pts.vlas_cvc_dorsal, mousePos);
            ctx.save();
            ctx.strokeStyle = 'rgba(6, 182, 212, 0.4)';
            ctx.setLineDash([2, 4]);
            ctx.beginPath();
            ctx.moveTo(mousePos.x, mousePos.y);
            ctx.lineTo(pM_preview.x, pM_preview.y);
            ctx.stroke();
            ctx.restore();
        }
        if (pts.la_dorsal_top) {
            const pM = getPerpendicularPoint(pts.carina, pts.vlas_cvc_dorsal, pts.la_dorsal_top);
            drawLine(pts.la_dorsal_top, pM, '#06b6d4', 3);
        }
    }

    // --- 2. Spine Ruler ---
    if (pts.t4_front && pts.spine_axis) {
        const dx = pts.spine_axis.x - pts.t4_front.x;
        const dy = pts.spine_axis.y - pts.t4_front.y;
        const angle = Math.atan2(dy, dx);
        ctx.save();
        ctx.strokeStyle = 'rgba(16, 185, 129, 0.3)';
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.moveTo(pts.t4_front.x, pts.t4_front.y);
        ctx.lineTo(pts.t4_front.x + Math.cos(angle) * 2000, pts.t4_front.y + Math.sin(angle) * 2000);
        ctx.stroke();
        ctx.restore();

        const drawRulerLine = (length, offset, color, isDashed = false, startOffset = 0) => {
            const start = {
                x: pts.t4_front.x + Math.cos(angle + Math.PI / 2) * offset + Math.cos(angle) * startOffset,
                y: pts.t4_front.y + Math.sin(angle + Math.PI / 2) * offset + Math.sin(angle) * startOffset
            };
            const end = {
                x: start.x + Math.cos(angle) * length,
                y: start.y + Math.sin(angle) * length
            };
            drawLine(start, end, color, 4, isDashed);
        };

        if (pts.carina && pts.apex) {
            const vhsL = dist(pts.carina, pts.apex);
            drawRulerLine(vhsL, 20, '#ef4444'); // VHS L (赤・実線)

            if (pts.vhs_s_cvc_ventral && pts.vhs_s_cranial) {
                const longVec = { x: pts.apex.x - pts.carina.x, y: pts.apex.y - pts.carina.y };
                const longLen = Math.sqrt(longVec.x ** 2 + longVec.y ** 2);
                const normVec = { x: -longVec.y / longLen, y: longVec.x / longLen };
                const sVec = { x: pts.vhs_s_cranial.x - pts.vhs_s_cvc_ventral.x, y: pts.vhs_s_cranial.y - pts.vhs_s_cvc_ventral.y };
                const vhsS = Math.abs(sVec.x * normVec.x + sVec.y * normVec.y);

                // VHS SもT4から独立して並べる (オフセットをずらす)
                drawRulerLine(vhsS, 40, '#ef4444', true); // VHS S (赤・点線)
            }
        }
        if (pts.carina && pts.vlas_cvc_dorsal) {
            drawRulerLine(dist(pts.carina, pts.vlas_cvc_dorsal), 60, '#eab308'); // VLAS (黄)
        }
        if (pts.carina && pts.vlas_cvc_dorsal && pts.la_dorsal_top) {
            drawRulerLine(pointLineDist(pts.la_dorsal_top, pts.carina, pts.vlas_cvc_dorsal), 80, '#06b6d4'); // M-VLAS (水色)
        }
    }

    // --- 3. Points (Dots) ---
    for (const id in points) {
        // 測定完了後は、T4前縁と背骨軸のドットを非表示にする
        if (currentStep >= KEYPOINTS.length && (id === 't4_front' || id === 'spine_axis')) {
            continue;
        }

        const p = points[id];
        if (id === 't4_front' || id === 'spine_axis') ctx.fillStyle = '#10b981';
        else if (id === 'vlas_cvc_dorsal' || id.includes('vlas')) ctx.fillStyle = '#eab308';
        else if (id.startsWith('vhs_s')) ctx.fillStyle = '#f87171';
        else ctx.fillStyle = '#ef4444';
        if (id === 'la_dorsal_top') ctx.fillStyle = '#06b6d4';
        ctx.beginPath();
        ctx.arc(p.x, p.y, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'white';
        ctx.lineWidth = 2;
        ctx.stroke();
    }
}

function getPerpendicularPoint(a, b, p) {
    const ap = { x: p.x - a.x, y: p.y - a.y };
    const ab = { x: b.x - a.x, y: b.y - a.y };
    const ab2 = ab.x * ab.x + ab.y * ab.y;
    if (ab2 === 0) return a;
    const t = (ap.x * ab.x + ap.y * ab.y) / ab2;
    return { x: a.x + ab.x * t, y: a.y + ab.y * t };
}

function drawLine(p1, p2, color, width, dashed = false) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    if (dashed) ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.stroke();
    ctx.restore();
}

canvas.addEventListener('mousemove', (e) => {
    if (!isImageLoaded) return;
    const rect = canvas.getBoundingClientRect();
    mousePos.x = (e.clientX - rect.left) * (canvas.width / rect.width);
    mousePos.y = (e.clientY - rect.top) * (canvas.height / rect.height);
    draw();
});

canvas.addEventListener('mousedown', (e) => {
    if (!isImageLoaded || currentStep >= KEYPOINTS.length) return;
    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left) * (canvas.width / rect.width);
    const y = (e.clientY - rect.top) * (canvas.height / rect.height);
    const kp = KEYPOINTS[currentStep];
    points[kp.id] = { x, y };
    const item = document.getElementById(`item-${kp.id}`);
    item.classList.remove('active');
    item.classList.add('completed');
    item.querySelector('.coord').innerText = `${Math.round(x)},${Math.round(y)}`;
    currentStep++;
    updateStep();
    calculate();
    draw();
});

function updateStep() {
    if (!isImageLoaded) {
        guideOverlay.innerText = "画像を選択してください";
        return;
    }
    if (currentStep < KEYPOINTS.length) {
        const kp = KEYPOINTS[currentStep];
        document.getElementById('current-step-title').innerText = `${currentStep + 1}. ${kp.name}`;
        document.getElementById('current-step-desc').innerText = kp.desc;
        guideOverlay.innerText = kp.name + " を指定してください";
        const nextItem = document.getElementById(`item-${kp.id}`);
        if (nextItem) nextItem.classList.add('active');
    } else {
        document.getElementById('current-step-title').innerText = "測定完了";
        document.getElementById('current-step-desc').innerText = "すべてのポイントが指定されました。";
        guideOverlay.innerText = "測定完了";
    }
}

function calculate() {
    if (points.carina && points.apex) {
        document.getElementById('vhs-l').innerText = dist(points.carina, points.apex).toFixed(1);
    }
    if (points.carina && points.apex && points.vhs_s_cvc_ventral && points.vhs_s_cranial) {
        const longVec = { x: points.apex.x - points.carina.x, y: points.apex.y - points.carina.y };
        const longLen = Math.sqrt(longVec.x ** 2 + longVec.y ** 2);
        const normVec = { x: -longVec.y / longLen, y: longVec.x / longLen };
        const sVec = { x: points.vhs_s_cranial.x - points.vhs_s_cvc_ventral.x, y: points.vhs_s_cranial.y - points.vhs_s_cvc_ventral.y };
        document.getElementById('vhs-s').innerText = Math.abs(sVec.x * normVec.x + sVec.y * normVec.y).toFixed(1);
    }
    if (points.carina && points.vlas_cvc_dorsal) {
        document.getElementById('vlas').innerText = dist(points.carina, points.vlas_cvc_dorsal).toFixed(1);
        if (points.la_dorsal_top) {
            document.getElementById('m-vlas').innerText = pointLineDist(points.la_dorsal_top, points.carina, points.vlas_cvc_dorsal).toFixed(1);
        }
    }
}

function dist(p1, p2) {
    return Math.sqrt(Math.pow(p2.x - p1.x, 2) + Math.pow(p2.y - p1.y, 2));
}

function pointLineDist(p, a, b) {
    const num = Math.abs((b.y - a.y) * p.x - (b.x - a.x) * p.y + b.x * a.y - b.y * a.x);
    const den = Math.sqrt(Math.pow(b.y - a.y, 2) + Math.pow(b.x - a.x, 2));
    return num / den;
}

function reset() {
    currentStep = 0;
    points = {};
    initList();
    updateStep();
    draw();
    ['vhs-l', 'vhs-s', 'vlas', 'm-vlas'].forEach(id => document.getElementById(id).innerText = '-');
}

function saveData() {
    if (!isImageLoaded) return;

    const data = {
        metadata: {
            timestamp: new Date().toISOString(),
            tool: "MMVD-Annotator-v1",
            source_image: currentFileName, // 画像ファイル名
            image_size: {
                width: img.width,
                height: img.height
            },
            unit: "pixels"
        },
        points: points,
        results: {
            vhs_l_px: document.getElementById('vhs-l').innerText,
            vhs_s_px: document.getElementById('vhs-s').innerText,
            vlas_px: document.getElementById('vlas').innerText,
            m_vlas_px: document.getElementById('m-vlas').innerText
        }
    };

    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;

    // 画像名に基づいたファイル名にする（例: xray.png -> annotation_xray.json）
    const baseName = currentFileName.split('.').slice(0, -1).join('.') || 'data';
    a.download = `annotation_${baseName}.json`;

    a.click();
    alert(`「${a.download}」をダウンロードしました。\n画像ファイル「${currentFileName}」セットで保管してください。`);
}

initList();
