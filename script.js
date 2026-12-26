(() => {
  "use strict";

  const config = window.SAVE_POINT_CONFIG;
  const $ = (selector) => document.querySelector(selector);
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  const ui = {
    game: $("#game-screen"), namePanel: $("#name-panel"), namePrompt: $("#name-prompt"), nameForm: $("#name-form"), nameInput: $("#visitor-name"), nameError: $("#name-error"),
    star: $("#save-star"), intro: $("#intro-dialog"), saveDialog: $("#save-dialog"), saveName: $("#save-name"),
    saveTime: $("#save-time"), saveMessage: $("#save-message"), saveButton: $("#save-button"), backButton: $("#back-button"),
    transition: $("#transition"), album: $("#album"), memories: $("#memory-grid"),
    letterScene: $("#letter-scene"), letterDialog: $("#letter-dialog"), dialogAvatar: $("#dialog-avatar"), dialogText: $("#letter-dialog-text"),
    dialogContinue: $("#dialog-continue"), dialogBack: $("#dialog-back"), envelopeArea: $("#envelope-area"),
    openLetter: $("#open-letter"), envelopeSprite: $("#envelope-sprite"), reader: $("#letter-reader"), page: $("#letter-page"), pageCount: $("#page-count"),
    pageBack: $("#page-back"), pageNext: $("#page-next"), cornerNext: $("#corner-next"), closeLetter: $("#close-letter"),
    returnButton: $("#return-button"), musicControl: $("#music-control"), musicToggle: $("#music-toggle"),
    musicVolume: $("#music-volume"), ost: $("#home-ost")
  };

  let visitorName = "";
  let selectedOption = 0;
  let dialogueIndex = 0;
  let dialogueStarted = false;
  let pageIndex = 0;
  let typing = false;

  const audioCache = {};
  const dialogueOptions = () => [ui.dialogContinue, ui.dialogBack];
  const saveOptions = () => [ui.saveButton, ui.backButton];

  function playSound(key) {
    if (!config.soundEnabled) return;

    const path = config.sounds?.[key];
    if (!path) return;

    audioCache[key] ||= new Audio(path);

    const audio = audioCache[key];
    audio.pause();
    audio.currentTime = 0;
    audio.play().catch(() => {});
  }

  function startMusic(volume = 0.12) {
    // Começa bem baixinho na tela inicial; a interação inicial também tenta
    // liberar a reprodução nos navegadores que bloqueiam autoplay com áudio.
    ui.ost.volume = volume;
    ui.ost.muted = false;
    ui.musicVolume.value = String(volume);
    ui.musicControl.hidden = false;

    ui.ost.play().catch(() => {
      ui.musicToggle.setAttribute("aria-label", "Reproduzir música");
    });
  }

  function startMusicOnFirstInteraction() {
    if (ui.ost.paused) startMusic(0.12);
  }

  function updateMusicControl() {
    const volume = Number(ui.musicVolume.value);

    ui.ost.volume = volume;

    if (volume > 0 && ui.ost.muted) {
      ui.ost.muted = false;
    }

    const muted = ui.ost.muted || volume === 0;

    ui.musicToggle.classList.toggle("is-muted", muted);
    ui.musicToggle.setAttribute("aria-pressed", String(muted));
    ui.musicToggle.setAttribute("aria-label", muted ? "Ativar música" : "Silenciar música");
  }

  function el(tag, className, text) {
    const node = document.createElement(tag);

    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;

    return node;
  }

  async function typeText(target, text, speed = config.typingSpeed || 38, withSound = false) {
    typing = true;
    target.textContent = "";

    for (const character of text) {
      target.textContent += character;

      if (withSound && character.trim()) {
        playSound("text");
      }

      await wait(speed);
    }

    typing = false;
  }

  // Tela inicial: apresentação e pedido do nome.
  async function typeNamePrompt() {
    const lines = [
      "* antes de abrir esta lembrança...",
      "* como você gostaria que eu te chamasse?"
    ];

    ui.namePrompt.replaceChildren();

    for (const [index, line] of lines.entries()) {
      const row = el("span", "name-prompt__line");
      ui.namePrompt.append(row);

      for (const character of line) {
        row.textContent += character;

        // Som de diálogo a cada caractere.
        if (character.trim()) {
          playSound("text");
        }

        const punctuationPause = /[.!?…]/.test(character)
          ? 420
          : /[,;:]/.test(character)
            ? 220
            : 0;

        await wait(82 + punctuationPause);
      }

      if (index < lines.length - 1) {
        ui.namePrompt.append(el("br"));
        await wait(650);
      }
    }

    await wait(300);
    ui.nameForm.hidden = false;
    ui.nameInput.focus();
  }

  // Digitação das mensagens da tela de SAVE.
  async function typeSaveLine(target, text, speed = 68) {
    target.textContent = "";

    for (const character of text) {
      target.textContent += character;

      // Som de diálogo a cada caractere.
      if (character.trim()) {
        playSound("text");
      }

      // A pontuação ganha uma pausa própria, como nas caixas de diálogo do jogo.
      const pause = /[.!?…]/.test(character)
        ? 360
        : /[,;:]/.test(character)
          ? 190
          : 0;

      await wait(speed + pause);
    }
  }

  async function typeSaveMessage() {
    ui.saveMessage.replaceChildren();

    const lines = [
      "* O nosso primeiro mês...",
      "* desde aquele 01/12 em que começamos a namorar.",
      "* Um mês de carinho, risadas e pequenos momentos",
      "* que eu quero guardar com muito cuidado."
    ];

    for (const text of lines) {
      const line = el("span", "save-message__line");
      ui.saveMessage.append(line);

      await typeSaveLine(line, text, 68);

      ui.saveMessage.append(el("br"));
      await wait(430);
    }

    await wait(300);

    const last = el("span", "save-message__line");
    last.append(document.createTextNode("* Isso te enche de "));

    const determination = el("strong", "determination");
    last.append(determination);

    ui.saveMessage.append(last);

    await typeSaveLine(determination, "DETERMINAÇÃO", 115);

    ui.saveMessage.append(document.createTextNode("."));
    await wait(350);
  }

  function updateClock() {
    ui.saveTime.textContent = new Intl.DateTimeFormat("pt-BR", {
      hour: "2-digit",
      minute: "2-digit"
    }).format(new Date());
  }

  function selectOption(options, index, play = true) {
    const next = Math.max(0, Math.min(options.length - 1, index));

    if (next === selectedOption) return;

    selectedOption = next;

    options.forEach((button, i) => {
      button.classList.toggle("is-selected", i === selectedOption);
      button.querySelector(".heart-cursor")?.classList.toggle("is-visible", i === selectedOption);
    });

    if (play) playSound("move");
  }

  function assetUrl(path) {
    if (!path) return "";

    try {
      return new URL(path.replace(/^\.\//, ""), document.baseURI).href;
    } catch {
      return path;
    }
  }

  function createSticker(path, className) {
    if (!path) return null;

    const image = new Image();
    image.className = `sticker ${className || ""}`;
    image.alt = "";
    image.decoding = "async";
    image.addEventListener("error", () => image.remove(), { once: true });
    image.src = assetUrl(path);

    return image;
  }

  function renderMemories() {
    ui.memories.replaceChildren();

    (config.memories || []).forEach((memory, index) => {
      const card = el("figure", "memory-card");
      const frame = el("div", "polaroid");
      const photo = el("div", "polaroid__photo");
      const caption = el("figcaption", "polaroid__caption", memory.caption || "");

      if (memory.image) {
        const image = new Image();

        image.alt = memory.caption || `Memória ${index + 1}`;
        image.loading = "eager";
        image.decoding = "async";
        image.addEventListener("error", () => {
          image.remove();
          photo.textContent = "não foi possível carregar esta foto";
          photo.classList.add("polaroid__photo--empty");
        }, { once: true });
        image.src = assetUrl(memory.image);
        photo.append(image);
      } else {
        photo.textContent = "adicione sua foto aqui";
        photo.classList.add("polaroid__photo--empty");
      }

      frame.append(photo, caption);
      card.append(frame);

      // Aceita tanto uma chave de config.stickers quanto um caminho direto.
      const stickerPath = config.stickers?.[memory.sticker] || memory.sticker;
      const stickerClass = `sticker--memory sticker--${memory.sticker || "default"}`;
      const sticker = createSticker(stickerPath, stickerClass);

      if (sticker) card.append(sticker);

      ui.memories.append(card);
    });
  }

  async function beginExperience() {
    visitorName = ui.nameInput.value.trim().replace(/\s+/g, " ").slice(0, 16);

    if (!visitorName) return;

    const allowedNames = new Set(["ivan", "pedro ivan", "anjinho"]);
    const normalizedName = visitorName.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR");

    if (!allowedNames.has(normalizedName)) {
      ui.nameError.hidden = false;
      ui.nameInput.setAttribute("aria-invalid", "true");
      ui.nameInput.focus();
      return;
    }

    ui.nameError.hidden = true;
    ui.nameInput.removeAttribute("aria-invalid");

    // Ao confirmar o nome, a OST sobe do volume ambiente para 35%.
    startMusic(0.35);

    ui.namePanel.classList.add("fade-out");

    await wait(500);

    ui.namePanel.hidden = true;
    ui.star.hidden = false;

    await wait(80);

    ui.star.classList.add("is-visible");

    await wait(1250);

    ui.intro.hidden = false;
    ui.intro.classList.add("is-visible");

    await typeText(
      ui.intro,
      "* ah... você chegou.\n* tem uma lembrança esperando por você."
    );

    ui.star.disabled = false;
  }

  async function openSaveDialog() {
    ui.star.disabled = true;
    ui.intro.hidden = true;
    ui.saveDialog.hidden = false;
    ui.saveName.textContent = visitorName.toUpperCase();

    updateClock();

    selectedOption = 0;
    selectOption(saveOptions(), 0, false);

    await typeSaveMessage();
  }

  function closeSaveDialog() {
    ui.saveDialog.hidden = true;
    ui.intro.hidden = false;
    ui.star.disabled = false;
  }

  async function saveProgress() {
    playSound("save");

    ui.saveButton.disabled = true;
    ui.backButton.disabled = true;

    ui.transition.classList.add("is-active");

    await wait(1000);

    ui.game.hidden = true;
    ui.album.hidden = false;

    window.scrollTo({ top: 0, behavior: "instant" });

    await wait(650);

    ui.transition.classList.remove("is-active");

    ui.saveButton.disabled = false;
    ui.backButton.disabled = false;

    observeDialogue();
  }

  function observeDialogue() {
    if (dialogueStarted) return;

    if (!("IntersectionObserver" in window)) {
      dialogueStarted = true;
      showDialogue(0);
      return;
    }

    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        observer.disconnect();
        dialogueStarted = true;
        showDialogue(0);
      }
    }, { threshold: 0.25 });

    observer.observe(ui.letterScene);
  }

  function showDialogue(index) {
    const lines = config.letter.dialogues || [];

    dialogueIndex = Math.max(0, Math.min(lines.length - 1, index));

    const item = lines[dialogueIndex];

    ui.dialogAvatar.src = item.avatar;
    ui.dialogAvatar.alt = "Expressão da Suellen";

    ui.dialogBack.hidden = dialogueIndex === 0;

    ui.dialogContinue.querySelector("span").textContent =
      dialogueIndex === lines.length - 1 ? "Concluir" : "Continuar";

    selectedOption = 0;
    selectOption(dialogueOptions(), 0, false);

    typeText(ui.dialogText, item.text, 35, true);
  }

  function finishDialogue() {
    ui.letterDialog.hidden = true;
    ui.envelopeArea.hidden = false;
    ui.openLetter.focus();
  }

  function advanceDialogue() {
    if (typing) return;

    if (dialogueIndex < config.letter.dialogues.length - 1) {
      showDialogue(dialogueIndex + 1);
    } else {
      finishDialogue();
    }
  }

  function retreatDialogue() {
    if (typing) return;

    if (dialogueIndex > 0) {
      showDialogue(dialogueIndex - 1);
    }
  }

  function openLetter() {
    ui.envelopeArea.hidden = true;
    ui.reader.hidden = false;
    pageIndex = 0;
    renderPage();
  }

  function renderPage() {
    const pages = config.letter.pages;

    ui.page.src = pages[pageIndex];
    ui.page.alt = `Página ${pageIndex + 1} da carta`;
    ui.pageCount.textContent = `${pageIndex + 1} / ${pages.length}`;

    ui.pageBack.hidden = pageIndex === 0;
    ui.pageNext.hidden = pageIndex === pages.length - 1;
    ui.cornerNext.hidden = pageIndex === pages.length - 1;
    ui.closeLetter.hidden = pageIndex !== pages.length - 1;
  }

  function nextPage() {
    if (pageIndex < config.letter.pages.length - 1) {
      pageIndex += 1;
      renderPage();
    }
  }

  function previousPage() {
    if (pageIndex > 0) {
      pageIndex -= 1;
      renderPage();
    }
  }

  function closeLetter() {
    ui.reader.hidden = true;
    ui.envelopeArea.hidden = false;
  }

  function returnToSavePoint() {
    ui.album.hidden = true;
    ui.game.hidden = false;
    ui.saveDialog.hidden = true;
    ui.intro.hidden = false;
    ui.star.disabled = false;

    window.scrollTo({ top: 0, behavior: "instant" });
  }

  function handleKeyboard(event) {
    if (ui.album.hidden) {
      if (!ui.saveDialog.hidden) {
        if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "a", "A", "d", "D"].includes(event.key)) {
          event.preventDefault();
          selectOption(saveOptions(), selectedOption === 0 ? 1 : 0);
        } else if (event.key.toLowerCase() === "z") {
          event.preventDefault();
          saveOptions()[selectedOption].click();
        } else if (event.key.toLowerCase() === "x") {
          event.preventDefault();
          closeSaveDialog();
        }
      }

      return;
    }

    if (!ui.letterDialog.hidden) {
      if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "a", "A", "d", "D"].includes(event.key)) {
        event.preventDefault();
        selectOption(dialogueOptions(), selectedOption === 0 ? 1 : 0);
      } else if (event.key.toLowerCase() === "z") {
        event.preventDefault();

        if (selectedOption === 0) {
          advanceDialogue();
        } else {
          retreatDialogue();
        }
      } else if (event.key.toLowerCase() === "x") {
        event.preventDefault();
        retreatDialogue();
      }
    } else if (!ui.envelopeArea.hidden) {
      if (event.key.toLowerCase() === "z" || event.key === "Enter") {
        openLetter();
      }

      if (event.key.toLowerCase() === "x") {
        returnToSavePoint();
      }
    } else if (!ui.reader.hidden) {
      if (event.key === "ArrowRight" || event.key.toLowerCase() === "d" || event.key.toLowerCase() === "z") {
        if (pageIndex === config.letter.pages.length - 1 && event.key.toLowerCase() === "z") {
          closeLetter();
        } else {
          nextPage();
        }
      }

      if (event.key === "ArrowLeft" || event.key.toLowerCase() === "a") {
        previousPage();
      }

      if (event.key.toLowerCase() === "x") {
        if (pageIndex === 0) {
          closeLetter();
        } else {
          previousPage();
        }
      }
    }
  }

  function initialize() {
    ui.nameForm.addEventListener("submit", (event) => {
      event.preventDefault();
      beginExperience();
    });

    ui.nameInput.addEventListener("input", () => {
      ui.nameError.hidden = true;
      ui.nameInput.removeAttribute("aria-invalid");
    });

    ui.star.addEventListener("click", openSaveDialog);
    ui.saveButton.addEventListener("click", saveProgress);
    ui.backButton.addEventListener("click", closeSaveDialog);
    ui.dialogContinue.addEventListener("click", advanceDialogue);
    ui.dialogBack.addEventListener("click", retreatDialogue);
    ui.openLetter.addEventListener("click", openLetter);

    // O envelope fica estático em repouso e reproduz o GIF apenas no hover/foco.
    const animateEnvelope = () => {
      ui.envelopeSprite.src = ui.envelopeSprite.dataset.animatedSrc;
    };

    const resetEnvelope = () => {
      ui.envelopeSprite.src = ui.envelopeSprite.dataset.staticSrc;
    };

    ui.openLetter.addEventListener("pointerenter", animateEnvelope);
    ui.openLetter.addEventListener("pointerleave", resetEnvelope);
    ui.openLetter.addEventListener("focus", animateEnvelope);
    ui.openLetter.addEventListener("blur", resetEnvelope);

    ui.pageNext.addEventListener("click", nextPage);
    ui.cornerNext.addEventListener("click", nextPage);
    ui.pageBack.addEventListener("click", previousPage);
    ui.closeLetter.addEventListener("click", closeLetter);
    ui.returnButton.addEventListener("click", returnToSavePoint);

    ui.musicVolume.addEventListener("input", updateMusicControl);

    ui.musicToggle.addEventListener("click", () => {
      if (ui.ost.paused) {
        ui.ost.muted = false;
        ui.ost.play().catch(() => {});
      } else {
        ui.ost.muted = !ui.ost.muted;
      }

      updateMusicControl();
    });

    [...saveOptions(), ...dialogueOptions()].forEach((button) => {
      button.addEventListener("mouseenter", () => {
        const options =
          button === ui.saveButton || button === ui.backButton
            ? saveOptions()
            : dialogueOptions();

        selectOption(options, options.indexOf(button));
      });
    });

    window.addEventListener("keydown", handleKeyboard);

    startMusic(0.12);

    window.addEventListener("pointerdown", startMusicOnFirstInteraction, { once: true });
    window.addEventListener("keydown", startMusicOnFirstInteraction, { once: true });

    renderMemories();
    typeNamePrompt();
  }

  initialize();
})();