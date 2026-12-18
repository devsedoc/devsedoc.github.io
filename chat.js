/* =================================================================
   Devang Sharma portfolio: chat assistant
   ------------------------------------------------------------------
   The chat panel's HTML is in index.html (the block with id="chat").
   This file only wires it up: opening and closing, sending the
   conversation to the chat function, and showing the reply.

   The Gemini key is NOT here and never should be. It lives on the
   server (see the portfolio-chat-api project). This file only knows
   the server's address.

   1. Settings
   2. Show the widget (only if ENDPOINT is set)
   3. Messages (safe text, links limited to Devang's own pages)
   4. Sending a question
   5. Opening, closing, keyboard
   ================================================================= */

(function () {
  "use strict";

  /* -----------------------------------------------------------------
     1. SETTINGS
     ----------------------------------------------------------------- */

  // The address of the deployed chat function, for example
  // "https://portfolio-chat-api.vercel.app/api/chat".
  // While this is empty the chat button stays hidden and the site looks
  // exactly as it did before.
  var ENDPOINT = "";

  var EMAIL = "devangsharma200623@gmail.com";
  var MAX_HISTORY = 7;     // messages sent with each question (the server allows 8)
  var TIMEOUT_MS = 25000;  // give up waiting after this long
  var GREETING =
    "Hi, I'm an AI assistant for this portfolio. Ask me about Devang's projects, skills or availability.";

  // Replies can only link to these places. Anything else stays plain text,
  // so a tricked model can't send visitors to a look-alike site.
  var LINK_PREFIXES = [
    "https://devsedoc.github.io",
    "https://github.com/devsedoc",
    "https://learnloop-devsedoc.vercel.app",
    "https://www.linkedin.com/in/devangsharmaa",
    "https://drive.google.com/file/d/1S_Kn_4mSB1bEER8DArTwMffXhNS050Y7/"
  ];

  /* -----------------------------------------------------------------
     2. SHOW THE WIDGET
     ----------------------------------------------------------------- */
  var root = document.getElementById("chat");
  var launcher = document.getElementById("chat-launcher");
  var panel = document.getElementById("chat-panel");
  var log = document.getElementById("chat-log");
  var form = document.getElementById("chat-form");
  var input = document.getElementById("chat-input");
  var sendButton = document.getElementById("chat-send");
  var closeButton = document.getElementById("chat-close");
  var chips = document.getElementById("chat-chips");

  if (!ENDPOINT || !root || !launcher || !panel || !log || !form || !input) return;

  root.hidden = false;
  document.body.classList.add("has-chat"); // leaves room above the footer

  var history = []; // what the server sees: user, assistant, user, ...
  var busy = false;
  var greeted = false;

  /* -----------------------------------------------------------------
     3. MESSAGES
     Everything is added with textContent / createTextNode, never
     innerHTML, so a reply can't inject HTML into the page.
     ----------------------------------------------------------------- */
  var tokenPattern = new RegExp(
    "(https?:\\/\\/[^\\s<>\"']+|" + EMAIL.replace(/\./g, "\\.") + ")",
    "g"
  );

  function isAllowedLink(url) {
    return LINK_PREFIXES.some(function (prefix) {
      return url.indexOf(prefix) === 0;
    });
  }

  // Puts text into an element, turning Devang's own links and his email
  // into real links.
  function renderText(el, text) {
    el.textContent = "";
    var last = 0;
    var match;
    tokenPattern.lastIndex = 0;

    while ((match = tokenPattern.exec(text))) {
      var token = match[0];
      var trailing = "";
      var isEmail = token === EMAIL;

      if (!isEmail) {
        var tail = token.match(/[.,;:!?)\]]+$/); // punctuation after a URL
        if (tail) {
          trailing = tail[0];
          token = token.slice(0, token.length - trailing.length);
        }
      }

      el.appendChild(document.createTextNode(text.slice(last, match.index)));

      if (isEmail || isAllowedLink(token)) {
        var link = document.createElement("a");
        link.textContent = token;
        if (isEmail) {
          link.href = "mailto:" + token;
        } else {
          link.href = token;
          link.target = "_blank";
          link.rel = "noopener noreferrer";
          var hint = document.createElement("span");
          hint.className = "visually-hidden";
          hint.textContent = " (opens in a new tab)";
          link.appendChild(hint);
        }
        el.appendChild(link);
      } else {
        el.appendChild(document.createTextNode(token));
      }
      el.appendChild(document.createTextNode(trailing));
      last = match.index + match[0].length;
    }
    el.appendChild(document.createTextNode(text.slice(last)));
  }

  function addMessage(role, text) {
    var wrap = document.createElement("div");
    wrap.className = "chat__msg chat__msg--" + role;

    var who = document.createElement("span");
    who.className = "chat__who";
    who.textContent = role === "user" ? "you" : "ai";

    var body = document.createElement("p");
    body.className = "chat__text";
    renderText(body, text);

    wrap.appendChild(who);
    wrap.appendChild(body);
    log.appendChild(wrap);
    log.scrollTop = log.scrollHeight;
    return wrap;
  }

  function fillMessage(wrap, text, isError) {
    renderText(wrap.querySelector(".chat__text"), text);
    wrap.classList.remove("is-pending");
    if (isError) wrap.classList.add("is-error");
    log.scrollTop = log.scrollHeight;
  }

  /* -----------------------------------------------------------------
     4. SENDING A QUESTION
     ----------------------------------------------------------------- */
  function setBusy(on) {
    busy = on;
    sendButton.disabled = on;
    log.setAttribute("aria-busy", String(on));
  }

  // A short, kind sentence for whatever went wrong.
  function errorText(error) {
    if (error && error.serverMessage) return error.serverMessage;
    if (error && error.name === "AbortError") {
      return "That took too long. Please try again, or email Devang at " + EMAIL + ".";
    }
    return "I couldn't reach the assistant just now. You can email Devang at " + EMAIL + " instead.";
  }

  function send(question) {
    question = question.trim();
    if (!question || busy) return;

    if (chips) chips.hidden = true;
    addMessage("user", question);
    history.push({ role: "user", content: question });

    var pending = addMessage("assistant", "Thinking...");
    pending.classList.add("is-pending");
    setBusy(true);

    var controller = new AbortController();
    var timer = setTimeout(function () { controller.abort(); }, TIMEOUT_MS);

    fetch(ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messages: history.slice(-MAX_HISTORY) }),
      signal: controller.signal
    })
      .then(function (response) {
        return response.json().then(
          function (data) { return { ok: response.ok, data: data || {} }; },
          function () { return { ok: response.ok, data: {} }; }
        );
      })
      .then(function (result) {
        if (!result.ok || typeof result.data.reply !== "string") {
          var failure = new Error("chat failed");
          failure.serverMessage = typeof result.data.error === "string" ? result.data.error : "";
          throw failure;
        }
        history.push({ role: "assistant", content: result.data.reply });
        fillMessage(pending, result.data.reply, false);
      })
      .catch(function (error) {
        history.pop(); // forget the question so the conversation stays valid
        fillMessage(pending, errorText(error), true);
      })
      .then(function () {
        clearTimeout(timer);
        setBusy(false);
        input.focus();
      });
  }

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    var question = input.value;
    input.value = "";
    send(question);
  });

  if (chips) {
    chips.addEventListener("click", function (event) {
      var chip = event.target.closest("button");
      if (chip) send(chip.textContent);
    });
  }

  /* -----------------------------------------------------------------
     5. OPENING, CLOSING, KEYBOARD
     ----------------------------------------------------------------- */
  function openChat() {
    panel.hidden = false;
    launcher.setAttribute("aria-expanded", "true");
    if (!greeted) {
      greeted = true;
      addMessage("assistant", GREETING);
    }
    input.focus();
  }

  function closeChat() {
    panel.hidden = true;
    launcher.setAttribute("aria-expanded", "false");
    launcher.focus();
  }

  launcher.addEventListener("click", function () {
    if (panel.hidden) openChat();
    else closeChat();
  });

  if (closeButton) closeButton.addEventListener("click", closeChat);

  root.addEventListener("keydown", function (event) {
    if (event.key === "Escape" && !panel.hidden) closeChat();
  });
})();
