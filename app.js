(function () {
  "use strict";

  const OUTPUT_WIDTH = 3508;
  const OUTPUT_HEIGHT = 4961;
  const PREVIEW_WIDTH = 877;
  const PREVIEW_HEIGHT = 1240;
  const A3_WIDTH_PT = 841.89;
  const A3_HEIGHT_PT = 1190.55;

  const templates = {
    gold: {
      name: "Золотой макет",
      src: "maket7.png",
      sourceWidth: 1446,
      sourceHeight: 2048,
      photoBox: { x: 132, y: 99, w: 1182, h: 1319 },
      photoFrame: { x: 132, y: 99, w: 1182, h: 1319, lineWidth: 10 },
      overlayRects: [
        { x: 0, y: 0, w: 1446, h: 2048 }
      ],
      textCover: { x: 96, y: 1576, w: 1254, h: 432 },
      text: {
        x: 99,
        y: 1685,
        w: 1249,
        familySize: 121,
        nameSize: 113,
        detailSize: 55,
        familyColor: "#6f0707",
        detailColor: "#4f3524",
        shadow: false,
        rankItalic: true
      },
      coverStyle: "gold"
    }
  };

  const state = {
    template: "gold",
    photo: null,
    photoName: "",
    fullName: "",
    rank: "",
    extraInfo: "",
    transform: { x: 0, y: 0, scale: 1 },
    templateImages: {}
  };

  const dom = {
    preview: document.getElementById("poster-preview"),
    form: document.getElementById("poster-form"),
    photoInput: document.getElementById("photo-input"),
    fullName: document.getElementById("full-name"),
    rank: document.getElementById("rank"),
    extraInfo: document.getElementById("extra-info"),
    scale: document.getElementById("photo-scale"),
    resetPhoto: document.getElementById("reset-photo"),
    error: document.getElementById("error-box"),
    templateName: document.getElementById("template-name"),
    downloadPdf: document.getElementById("download-pdf"),
    downloadPng: document.getElementById("download-png")
  };

  const ctx = dom.preview.getContext("2d");
  let drag = null;

  function loadImage(src) {
    return new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error("Не удалось прочитать изображение."));
      image.src = window.TEMPLATE_ASSETS?.[src] || src;
    });
  }

  async function bootstrap() {
    try {
      const entries = await Promise.all(
        Object.entries(templates).map(async ([key, template]) => [key, await loadImage(template.src)])
      );
      state.templateImages = Object.fromEntries(entries);
      bindEvents();
      dom.templateName.textContent = templates[state.template].name;
      renderPreview();
    } catch (error) {
      showError(error.message);
    }
  }

  function bindEvents() {
    dom.photoInput.addEventListener("change", handlePhotoInput);
    dom.fullName.addEventListener("input", (event) => {
      state.fullName = event.target.value;
      renderPreview();
    });
    dom.rank.addEventListener("input", (event) => {
      state.rank = event.target.value;
      renderPreview();
    });
    dom.extraInfo.addEventListener("input", (event) => {
      state.extraInfo = event.target.value;
      renderPreview();
    });
    dom.scale.addEventListener("input", (event) => {
      state.transform.scale = Number(event.target.value);
      renderPreview();
    });
    dom.resetPhoto.addEventListener("click", () => {
      state.transform = { x: 0, y: 0, scale: 1 };
      dom.scale.value = "1";
      renderPreview();
    });
    dom.downloadPng.addEventListener("click", () => downloadPng());
    dom.downloadPdf.addEventListener("click", () => downloadPdf());

    dom.preview.addEventListener("pointerdown", startDrag);
    dom.preview.addEventListener("pointermove", moveDrag);
    dom.preview.addEventListener("pointerup", endDrag);
    dom.preview.addEventListener("pointercancel", endDrag);
    dom.preview.addEventListener("wheel", handleWheel, { passive: false });
  }

  function handlePhotoInput(event) {
    const file = event.target.files[0];
    clearError();

    if (!file) {
      state.photo = null;
      state.photoName = "";
      renderPreview();
      return;
    }

    if (!file.type.startsWith("image/")) {
      showError("Файл не является изображением.");
      event.target.value = "";
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const image = new Image();
      image.onload = () => {
        state.photo = image;
        state.photoName = file.name;
        state.transform = { x: 0, y: 0, scale: 1 };
        dom.scale.value = "1";
        renderPreview();
      };
      image.onerror = () => showError("Не удалось прочитать изображение.");
      image.src = reader.result;
    };
    reader.onerror = () => showError("Не удалось прочитать изображение.");
    reader.readAsDataURL(file);
  }

  function showError(message) {
    dom.error.textContent = message;
  }

  function clearError() {
    dom.error.textContent = "";
  }

  function validateForExport() {
    clearError();
    if (!state.photo) {
      showError("Фото не загружено.");
      return false;
    }

    if (!state.fullName.trim()) {
      showError("ФИО пустое.");
      return false;
    }

    return true;
  }

  function renderPreview() {
    renderPoster(dom.preview, PREVIEW_WIDTH, PREVIEW_HEIGHT);
  }

  function renderPoster(canvas, width, height) {
    const context = canvas.getContext("2d");
    const template = templates[state.template];
    const templateImage = state.templateImages[state.template];

    canvas.width = width;
    canvas.height = height;
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = "high";
    context.clearRect(0, 0, width, height);

    if (!templateImage) {
      context.fillStyle = "#f4ead7";
      context.fillRect(0, 0, width, height);
      return;
    }

    context.drawImage(templateImage, 0, 0, width, height);

    if (state.photo) {
      const photoBox = sourceRectToCanvas(template.photoBox, template, width, height);
      drawPhoto(context, state.photo, photoBox, state.transform);
      drawPhotoFrame(context, template, width, height);
      drawTemplateOverlays(context, templateImage, template, width, height);
    } else {
      drawEmptyPhotoHint(context, template, width, height);
    }

    coverOriginalText(context, template, width, height);
    drawPosterText(context, template, width, height);
  }

  function sourceRectToCanvas(rect, template, width, height) {
    return {
      x: (rect.x / template.sourceWidth) * width,
      y: (rect.y / template.sourceHeight) * height,
      w: (rect.w / template.sourceWidth) * width,
      h: (rect.h / template.sourceHeight) * height
    };
  }

  function drawPhoto(context, photo, box, transform) {
    const coverScale = Math.max(box.w / photo.width, box.h / photo.height) * transform.scale;
    const drawWidth = photo.width * coverScale;
    const drawHeight = photo.height * coverScale;
    const x = box.x + (box.w - drawWidth) / 2 + transform.x * box.w;
    const y = box.y + (box.h - drawHeight) / 2 + transform.y * box.h;

    context.save();
    context.beginPath();
    context.rect(box.x, box.y, box.w, box.h);
    context.clip();
    context.fillStyle = "#efe5d2";
    context.fillRect(box.x, box.y, box.w, box.h);
    context.drawImage(photo, x, y, drawWidth, drawHeight);
    context.restore();
  }

  function drawTemplateOverlays(context, templateImage, template, width, height) {
    template.overlayRects.forEach((rect) => {
      const target = sourceRectToCanvas(rect, template, width, height);
      context.drawImage(
        templateImage,
        rect.x,
        rect.y,
        rect.w,
        rect.h,
        target.x,
        target.y,
        target.w,
        target.h
      );
    });
  }

  function drawPhotoFrame(context, template, width, height) {
    if (!template.photoFrame) {
      return;
    }

    const frame = sourceRectToCanvas(template.photoFrame, template, width, height);
    const lineWidth = template.photoFrame.lineWidth * (width / template.sourceWidth);
    context.save();
    context.strokeStyle = "#fffdf8";
    context.lineWidth = lineWidth;
    context.strokeRect(
      frame.x + lineWidth / 2,
      frame.y + lineWidth / 2,
      frame.w - lineWidth,
      frame.h - lineWidth
    );
    context.restore();
  }

  function drawEmptyPhotoHint(context, template, width, height) {
    if (template.coverStyle === "gold") {
      return;
    }

    const box = sourceRectToCanvas(template.photoBox, template, width, height);
    context.save();
    context.globalAlpha = 0.35;
    context.fillStyle = "#d8c3a0";
    context.fillRect(box.x, box.y, box.w, box.h);
    context.globalAlpha = 1;
    context.strokeStyle = "rgba(98, 63, 29, 0.45)";
    context.lineWidth = Math.max(2, width * 0.002);
    context.strokeRect(box.x, box.y, box.w, box.h);
    context.restore();
    drawTemplateOverlays(context, state.templateImages[state.template], template, width, height);
  }

  function coverOriginalText(context, template, width, height) {
    const cover = sourceRectToCanvas(template.textCover, template, width, height);
    context.save();

    if (template.coverStyle === "gold") {
      const gradient = context.createLinearGradient(0, cover.y, 0, cover.y + cover.h);
      gradient.addColorStop(0, "#f4dfb0");
      gradient.addColorStop(0.58, "#f8eac8");
      gradient.addColorStop(1, "#ebcf91");
      context.fillStyle = gradient;
      context.fillRect(cover.x, cover.y, cover.w, cover.h);
      addPaperSpeckles(context, cover, width, 0.09);
    } else {
      const gradient = context.createLinearGradient(0, cover.y, 0, cover.y + cover.h);
      gradient.addColorStop(0, "#b98d51");
      gradient.addColorStop(0.55, "#caa063");
      gradient.addColorStop(1, "#a97a3f");
      context.fillStyle = gradient;
      context.fillRect(cover.x, cover.y, cover.w, cover.h);
      addPaperSpeckles(context, cover, width, 0.11);
    }

    context.restore();
  }

  function addPaperSpeckles(context, rect, width, alpha) {
    const count = Math.max(45, Math.round(width / 12));
    context.save();
    context.globalAlpha = alpha;
    for (let index = 0; index < count; index += 1) {
      const x = rect.x + pseudoRandom(index * 17) * rect.w;
      const y = rect.y + pseudoRandom(index * 31) * rect.h;
      const radius = Math.max(0.5, width * 0.0009 * pseudoRandom(index * 43));
      context.beginPath();
      context.fillStyle = index % 2 === 0 ? "#6b451e" : "#fff1cf";
      context.arc(x, y, radius, 0, Math.PI * 2);
      context.fill();
    }
    context.restore();
  }

  function pseudoRandom(seed) {
    const value = Math.sin(seed + 2.137) * 10000;
    return value - Math.floor(value);
  }

  function drawPosterText(context, template, width, height) {
    const settings = template.text;
    const sx = width / template.sourceWidth;
    const sy = height / template.sourceHeight;
    const x = settings.x * sx;
    const y = settings.y * sy;
    const maxWidth = settings.w * sx;
    const [family, restName] = splitName(state.fullName);
    const rank = state.rank.trim();
    const extra = state.extraInfo.trim();
    const detailLine = [rank, extra].filter(Boolean).join("  ");

    context.save();
    context.textAlign = "center";
    context.textBaseline = "middle";

    if (settings.shadow) {
      context.shadowColor = "rgba(0, 0, 0, 0.58)";
      context.shadowOffsetX = Math.max(1, width * 0.002);
      context.shadowOffsetY = Math.max(1, width * 0.002);
      context.shadowBlur = Math.max(1, width * 0.0008);
    }

    drawFittedLine(context, family || "Фамилия", x + maxWidth / 2, y, maxWidth, {
      size: settings.familySize * sy,
      minSize: 34 * sy,
      weight: "800",
      family: "Georgia, 'Times New Roman', serif",
      color: settings.familyColor
    });

    drawFittedLine(context, restName || "Имя Отчество", x + maxWidth / 2, y + settings.nameSize * sy, maxWidth, {
      size: settings.nameSize * sy,
      minSize: 32 * sy,
      weight: "800",
      family: "Georgia, 'Times New Roman', serif",
      color: settings.familyColor
    });

    context.shadowColor = "transparent";

    if (detailLine) {
      drawFittedLine(context, detailLine, x + maxWidth / 2, y + (settings.nameSize + settings.detailSize * 1.55) * sy, maxWidth, {
        size: settings.detailSize * sy,
        minSize: 22 * sy,
        weight: "800",
        style: settings.rankItalic ? "italic" : "normal",
        family: "Georgia, 'Times New Roman', serif",
        color: settings.detailColor
      });
    }

    context.restore();
  }

  function splitName(value) {
    const parts = value.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) {
      return ["", ""];
    }
    if (parts.length === 1) {
      return [parts[0], ""];
    }
    return [parts[0], parts.slice(1).join(" ")];
  }

  function drawFittedLine(context, text, x, y, maxWidth, options) {
    let size = options.size;
    const minSize = options.minSize;
    do {
      setCanvasFont(context, { ...options, size });
      if (context.measureText(text).width <= maxWidth || size <= minSize) {
        break;
      }
      size -= 2;
    } while (size > minSize);

    context.fillStyle = options.color;
    context.fillText(text, x, y);
  }

  function setCanvasFont(context, options) {
    const style = options.style || "normal";
    context.font = `${style} ${options.weight} ${Math.max(8, options.size)}px ${options.family}`;
  }

  function getPointer(event) {
    const rect = dom.preview.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * dom.preview.width,
      y: ((event.clientY - rect.top) / rect.height) * dom.preview.height
    };
  }

  function startDrag(event) {
    if (!state.photo) {
      return;
    }
    const pointer = getPointer(event);
    drag = {
      startX: pointer.x,
      startY: pointer.y,
      originX: state.transform.x,
      originY: state.transform.y
    };
    dom.preview.setPointerCapture(event.pointerId);
  }

  function moveDrag(event) {
    if (!drag) {
      return;
    }
    const template = templates[state.template];
    const box = sourceRectToCanvas(template.photoBox, template, dom.preview.width, dom.preview.height);
    const pointer = getPointer(event);
    state.transform.x = clamp(drag.originX + (pointer.x - drag.startX) / box.w, -0.65, 0.65);
    state.transform.y = clamp(drag.originY + (pointer.y - drag.startY) / box.h, -0.65, 0.65);
    renderPreview();
  }

  function endDrag(event) {
    if (drag) {
      drag = null;
      if (dom.preview.hasPointerCapture(event.pointerId)) {
        dom.preview.releasePointerCapture(event.pointerId);
      }
    }
  }

  function handleWheel(event) {
    if (!state.photo) {
      return;
    }
    event.preventDefault();
    const nextScale = clamp(state.transform.scale + (event.deltaY < 0 ? 0.05 : -0.05), 1, 2.5);
    state.transform.scale = nextScale;
    dom.scale.value = String(nextScale);
    renderPreview();
  }

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function renderFullCanvas() {
    const canvas = document.createElement("canvas");
    renderPoster(canvas, OUTPUT_WIDTH, OUTPUT_HEIGHT);
    return canvas;
  }

  async function downloadPng() {
    if (!validateForExport()) {
      return;
    }
    try {
      const canvas = renderFullCanvas();
      const blob = await canvasToBlob(canvas, "image/png");
      downloadBlob(blob, `${fileStem()}.png`);
    } catch (error) {
      showError(`Не удалось скачать PNG: ${error.message}`);
    }
  }

  async function downloadPdf() {
    if (!validateForExport()) {
      return;
    }
    try {
      const canvas = renderFullCanvas();
      const dataUrl = canvas.toDataURL("image/jpeg", 0.94);
      const jpegBytes = dataUrlToBytes(dataUrl);
      const pdfBytes = createPdfWithJpeg(jpegBytes, OUTPUT_WIDTH, OUTPUT_HEIGHT);
      const blob = new Blob([pdfBytes], { type: "application/pdf" });
      downloadBlob(blob, `${fileStem()}.pdf`);
    } catch (error) {
      showError(`Не удалось скачать PDF: ${error.message}`);
    }
  }

  function canvasToBlob(canvas, type) {
    return new Promise((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (blob) {
          resolve(blob);
        } else {
          reject(new Error("браузер не смог создать файл из макета"));
        }
      }, type);
    });
  }

  function fileStem() {
    const name = state.fullName.trim() || "shtender";
    const cleaned = name.replace(/[\\/:*?"<>|]+/g, " ").replace(/\s+/g, "-").replace(/^-|-$/g, "");
    return `shtender-${cleaned || "poster"}`;
  }

  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  function dataUrlToBytes(dataUrl) {
    const base64 = dataUrl.split(",")[1];
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index += 1) {
      bytes[index] = binary.charCodeAt(index);
    }
    return bytes;
  }

  function createPdfWithJpeg(jpegBytes, imageWidth, imageHeight) {
    const encoder = new TextEncoder();
    const parts = [];
    const offsets = [0];
    let length = 0;

    const append = (part) => {
      const bytes = typeof part === "string" ? encoder.encode(part) : part;
      parts.push(bytes);
      length += bytes.length;
    };

    const appendObject = (number, contentParts) => {
      offsets[number] = length;
      append(`${number} 0 obj\n`);
      contentParts.forEach(append);
      append("\nendobj\n");
    };

    append("%PDF-1.4\n");
    appendObject(1, ["<< /Type /Catalog /Pages 2 0 R >>"]);
    appendObject(2, ["<< /Type /Pages /Kids [3 0 R] /Count 1 >>"]);
    appendObject(3, [
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${A3_WIDTH_PT} ${A3_HEIGHT_PT}] `,
      "/Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>"
    ]);
    appendObject(4, [
      `<< /Type /XObject /Subtype /Image /Width ${imageWidth} /Height ${imageHeight} `,
      `/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpegBytes.length} >>\nstream\n`,
      jpegBytes,
      "\nendstream"
    ]);

    const stream = `q\n${A3_WIDTH_PT} 0 0 ${A3_HEIGHT_PT} 0 0 cm\n/Im0 Do\nQ\n`;
    appendObject(5, [`<< /Length ${encoder.encode(stream).length} >>\nstream\n${stream}endstream`]);

    const xrefOffset = length;
    append("xref\n0 6\n0000000000 65535 f \n");
    for (let index = 1; index <= 5; index += 1) {
      append(`${String(offsets[index]).padStart(10, "0")} 00000 n \n`);
    }
    append(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`);

    const pdf = new Uint8Array(length);
    let position = 0;
    parts.forEach((part) => {
      pdf.set(part, position);
      position += part.length;
    });
    return pdf;
  }

  bootstrap();
})();
