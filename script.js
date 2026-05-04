const navToggle = document.querySelector(".nav-toggle");
const navLinks = document.querySelectorAll(".nav-links a");
const shaderCanvas = document.querySelector("#warp-shader");
const bentoItems = [...document.querySelectorAll(".bento-item")];
const galleryModal = document.querySelector(".gallery-modal");
const modalImage = galleryModal?.querySelector(".modal-frame img");
const modalTitle = galleryModal?.querySelector(".modal-frame strong");
const modalDesc = galleryModal?.querySelector(".modal-frame span");
const modalClose = galleryModal?.querySelector(".modal-close");
const modalDock = galleryModal?.querySelector(".modal-dock");

navToggle.addEventListener("click", () => {
  const isOpen = document.body.classList.toggle("nav-open");
  navToggle.setAttribute("aria-expanded", String(isOpen));
});

navLinks.forEach((link) => {
  link.addEventListener("click", () => {
    document.body.classList.remove("nav-open");
    navToggle.setAttribute("aria-expanded", "false");
  });
});

const galleryItems = bentoItems.map((item, index) => ({
  index,
  image: item.dataset.image,
  title: item.dataset.title,
  desc: item.dataset.desc,
}));

let activeGalleryIndex = 0;

const setActiveGalleryItem = (index) => {
  const item = galleryItems[index];
  if (!item || !modalImage || !modalTitle || !modalDesc || !modalDock) return;

  activeGalleryIndex = index;
  modalImage.src = item.image;
  modalImage.alt = `${item.title} YouTube thumbnail preview`;
  modalTitle.textContent = item.title;
  modalDesc.textContent = item.desc;

  modalDock.querySelectorAll("button").forEach((button, buttonIndex) => {
    button.classList.toggle("active", buttonIndex === index);
  });
};

const openGallery = (index) => {
  if (!galleryModal) return;

  setActiveGalleryItem(index);
  galleryModal.classList.add("open");
  galleryModal.setAttribute("aria-hidden", "false");
  document.body.classList.add("modal-open");
  modalClose?.focus();
};

const closeGallery = () => {
  if (!galleryModal) return;

  galleryModal.classList.remove("open");
  galleryModal.setAttribute("aria-hidden", "true");
  document.body.classList.remove("modal-open");
};

if (modalDock) {
  galleryItems.forEach((item, index) => {
    const button = document.createElement("button");
    const image = document.createElement("img");
    button.type = "button";
    button.setAttribute("aria-label", `Preview ${item.title}`);
    image.src = item.image;
    image.alt = "";
    button.appendChild(image);
    button.addEventListener("click", () => setActiveGalleryItem(index));
    modalDock.appendChild(button);
  });
}

bentoItems.forEach((item, index) => {
  item.addEventListener("click", () => openGallery(index));
});

modalClose?.addEventListener("click", closeGallery);

galleryModal?.addEventListener("click", (event) => {
  if (event.target === galleryModal) {
    closeGallery();
  }
});

window.addEventListener("keydown", (event) => {
  if (!galleryModal?.classList.contains("open")) return;

  if (event.key === "Escape") {
    closeGallery();
  }

  if (event.key === "ArrowRight") {
    setActiveGalleryItem((activeGalleryIndex + 1) % galleryItems.length);
  }

  if (event.key === "ArrowLeft") {
    setActiveGalleryItem((activeGalleryIndex - 1 + galleryItems.length) % galleryItems.length);
  }
});

if (shaderCanvas) {
  const gl = shaderCanvas.getContext("webgl", {
    alpha: true,
    antialias: true,
    premultipliedAlpha: false,
  });

  if (gl) {
    const vertexShaderSource = `
      attribute vec2 aPosition;

      void main() {
        gl_Position = vec4(aPosition, 0.0, 1.0);
      }
    `;

    const fragmentShaderSource = `
      precision highp float;
      uniform vec2 iResolution;
      uniform float iTime;
      uniform vec2 iMouse;

      void main() {
        vec2 uv = (gl_FragCoord.xy - 0.5 * iResolution.xy) / iResolution.y;
        vec2 mouse = (iMouse - 0.5 * iResolution.xy) / iResolution.y;

        float t = iTime * 0.5;
        uv -= mouse * 0.34;

        float r = length(uv) * 0.8;
        vec3 finalColor = vec3(0.0);
        float offset = 0.01;

        finalColor.r = pow(fract(0.5 / length(uv + vec2(offset, 0.0)) + t * 2.0), 15.0);
        finalColor.g = pow(fract(0.5 / length(uv) + t * 2.0), 15.0);
        finalColor.b = pow(fract(0.5 / length(uv - vec2(offset, 0.0)) + t * 2.0), 15.0);

        float fade = smoothstep(0.0, 0.1, r);
        float cyanLift = smoothstep(0.08, 0.72, length(finalColor));
        finalColor *= fade;
        finalColor = mix(finalColor, vec3(0.0, 0.96, 1.0) * finalColor.g, cyanLift * 0.54);

        gl_FragColor = vec4(finalColor, 0.92);
      }
    `;

    const compileShader = (type, source) => {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      return shader;
    };

    const vertexShader = compileShader(gl.VERTEX_SHADER, vertexShaderSource);
    const fragmentShader = compileShader(gl.FRAGMENT_SHADER, fragmentShaderSource);
    const program = gl.createProgram();
    gl.attachShader(program, vertexShader);
    gl.attachShader(program, fragmentShader);
    gl.linkProgram(program);
    gl.useProgram(program);

    const positionBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW
    );

    const positionLocation = gl.getAttribLocation(program, "aPosition");
    const resolutionLocation = gl.getUniformLocation(program, "iResolution");
    const timeLocation = gl.getUniformLocation(program, "iTime");
    const mouseLocation = gl.getUniformLocation(program, "iMouse");
    const mouse = { x: 0.5, y: 0.5 };
    let animationFrame;

    gl.enableVertexAttribArray(positionLocation);
    gl.vertexAttribPointer(positionLocation, 2, gl.FLOAT, false, 0, 0);

    const resizeShader = () => {
      const rect = shaderCanvas.getBoundingClientRect();
      const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
      shaderCanvas.width = Math.max(1, Math.floor(rect.width * pixelRatio));
      shaderCanvas.height = Math.max(1, Math.floor(rect.height * pixelRatio));
      gl.viewport(0, 0, shaderCanvas.width, shaderCanvas.height);
      gl.uniform2f(resolutionLocation, shaderCanvas.width, shaderCanvas.height);
      gl.uniform2f(mouseLocation, shaderCanvas.width * mouse.x, shaderCanvas.height * mouse.y);
    };

    const updateMouse = (event) => {
      const rect = shaderCanvas.getBoundingClientRect();
      mouse.x = (event.clientX - rect.left) / rect.width;
      mouse.y = 1 - (event.clientY - rect.top) / rect.height;
      gl.uniform2f(mouseLocation, shaderCanvas.width * mouse.x, shaderCanvas.height * mouse.y);
    };

    const renderShader = (time) => {
      gl.uniform1f(timeLocation, time * 0.001);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      animationFrame = requestAnimationFrame(renderShader);
    };

    window.addEventListener("resize", resizeShader);
    window.addEventListener("mousemove", updateMouse);
    resizeShader();
    renderShader(0);

    window.addEventListener("pagehide", () => {
      cancelAnimationFrame(animationFrame);
      window.removeEventListener("resize", resizeShader);
      window.removeEventListener("mousemove", updateMouse);
      gl.deleteBuffer(positionBuffer);
      gl.deleteShader(vertexShader);
      gl.deleteShader(fragmentShader);
      gl.deleteProgram(program);
    });
  }
}
