window.__ModuleLoader__.load({
  id: '@local/dsh-chat-zoom',
  factory() {
    const STORAGE_KEY = 'dsh.chat-zoom.v1'
    const HUD_POSITION_KEY = 'dsh.chat-zoom.hud-position.v1'
    const CSS_VAR = '--dsh-chat-zoom'
    const STYLE_ID = 'dsh-chat-zoom-style'
    const HUD_ID = 'dsh-chat-zoom-hud'
    const MIN = 0.5
    const MAX = 3
    const KEY_FACTOR = 1.1
    const WHEEL_SENSITIVITY = 0.0012
    const WHEEL_DELTA_LIMIT = 150
    const SMOOTH_TAU_GESTURE = 16
    const SMOOTH_TAU_STEP = 30
    const SMOOTH_EPSILON = 0.0006
    const HUD_LIFETIME = 1800
    const PERSIST_DELAY = 150
    const COLUMN_SELECTOR = '[data-chat-flow]:not([data-step-process-content])'
    const CHAT_REGION_SELECTOR = '[data-slot="main.conversation"], [data-conversation-scroll]'
    const COMPOSER_SELECTOR = '[data-slot="conversation.composer"]'

    const clamp = (value) => Math.min(MAX, Math.max(MIN, value))
    const roundZoom = (value) => Math.round(value * 10000) / 10000
    function readZoom() {
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY)
        const value = raw == null ? 1 : Number(raw)
        return Number.isFinite(value) ? clamp(value) : 1
      } catch {
        return 1
      }
    }

    function writeZoom(zoom) {
      try {
        window.localStorage.setItem(STORAGE_KEY, String(roundZoom(zoom)))
      } catch {
        // Storage may be unavailable (private mode); zoom still works in memory.
      }
    }

    function readHudPosition() {
      try {
        const raw = window.localStorage.getItem(HUD_POSITION_KEY)
        if (raw == null) return null
        const parsed = JSON.parse(raw)
        if (!parsed || !Number.isFinite(parsed.left) || !Number.isFinite(parsed.top)) return null
        return { left: parsed.left, top: parsed.top }
      } catch {
        return null
      }
    }

    function apply(ctx) {
      const doc = document
      const root = doc.documentElement
      let zoom = roundZoom(readZoom())
      let displayed = zoom
      let target = zoom
      let smoothingTau = SMOOTH_TAU_STEP
      let style = null
      let hud = null
      let percentButton = null
      let shownPercent = null
      let rafId = 0
      let lastFrameTime = 0
      let hideTimer = 0
      let persistTimer = 0
      let hovering = false
      let focusWithin = false
      let drag = null
      let hasPosition = false

      const render = () => {
        if (style === null) return
        root.style.setProperty(CSS_VAR, String(roundZoom(displayed)))
      }

      const tick = (now) => {
        rafId = 0
        if (style === null) {
          lastFrameTime = 0
          return
        }
        const dt = lastFrameTime === 0 ? 16 : Math.min(64, Math.max(1, now - lastFrameTime))
        lastFrameTime = now
        const diff = target - displayed
        if (Math.abs(diff) <= SMOOTH_EPSILON) {
          displayed = target
          render()
          lastFrameTime = 0
          return
        }
        const alpha = 1 - Math.exp(-dt / smoothingTau)
        let next = displayed + diff * alpha
        if (Math.abs(target - next) <= SMOOTH_EPSILON) next = target
        displayed = next
        render()
        if (displayed === target) {
          lastFrameTime = 0
          return
        }
        rafId = window.requestAnimationFrame(tick)
      }

      const kick = () => {
        if (rafId !== 0 || style === null) return
        lastFrameTime = 0
        rafId = window.requestAnimationFrame(tick)
      }

      const armHideTimer = () => {
        window.clearTimeout(hideTimer)
        if (hud === null) return
        hideTimer = window.setTimeout(() => {
          hideTimer = 0
          if (hud === null) return
          if (hovering || drag !== null || focusWithin) {
            armHideTimer()
            return
          }
          hud.setAttribute('data-visible', 'false')
        }, HUD_LIFETIME)
      }

      const touchActivity = () => {
        if (hud === null) return
        hud.setAttribute('data-visible', 'true')
        armHideTimer()
      }

      const updateHudPercent = () => {
        if (percentButton === null) return
        const value = Math.round(target * 100)
        if (value === shownPercent) return
        shownPercent = value
        percentButton.textContent = `${value}%`
        percentButton.setAttribute('aria-label', `当前对话缩放 ${value}%，点击重置为 100%`)
        percentButton.title = `当前 ${value}% · 点击重置为 100%`
      }

      const persist = () => {
        window.clearTimeout(persistTimer)
        persistTimer = window.setTimeout(() => {
          persistTimer = 0
          writeZoom(target)
        }, PERSIST_DELAY)
      }

      const commit = (next, tau) => {
        if (style === null) return
        const value = roundZoom(clamp(next))
        smoothingTau = tau
        if (value !== target) {
          target = value
          updateHudPercent()
          persist()
          kick()
        } else {
          updateHudPercent()
        }
        touchActivity()
      }

      const zoomBy = (factor) => {
        if (style === null) return
        const next = target * factor
        const value = Math.abs(next - target) < 0.0005 ? target : Math.round(next * 100) / 100
        commit(value, SMOOTH_TAU_STEP)
      }

      const resetZoom = () => {
        commit(1, SMOOTH_TAU_STEP)
      }

      const inChat = (targetEl) => {
        if (!(targetEl instanceof Element)) return false
        if (targetEl.closest(COMPOSER_SELECTOR)) return false
        return Boolean(targetEl.closest(CHAT_REGION_SELECTOR))
      }

      const onWheel = (event) => {
        if (!(event.ctrlKey || event.metaKey)) return
        if (style === null || hud === null) return
        const targetEl = event.target
        const overHud = targetEl instanceof Node && hud.contains(targetEl)
        if (!overHud && !inChat(targetEl)) return
        if (event.deltaY === 0) return
        event.preventDefault()
        let delta = event.deltaY
        if (event.deltaMode === 1) delta *= 16
        else if (event.deltaMode === 2) delta *= 100
        delta = Math.max(-WHEEL_DELTA_LIMIT, Math.min(WHEEL_DELTA_LIMIT, delta))
        commit(target * Math.exp(-delta * WHEEL_SENSITIVITY), SMOOTH_TAU_GESTURE)
      }

      const makeButton = (action, text, label, title) => {
        const button = doc.createElement('button')
        button.type = 'button'
        button.dataset.action = action
        button.textContent = text
        button.setAttribute('aria-label', label)
        button.title = title
        return button
      }

      const pointerInsideHud = (x, y) => {
        if (hud === null) return false
        const rect = hud.getBoundingClientRect()
        return x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom
      }

      const saveHudPosition = () => {
        if (!hasPosition || hud === null) return
        const rect = hud.getBoundingClientRect()
        try {
          window.localStorage.setItem(HUD_POSITION_KEY, JSON.stringify({
            left: Math.round(rect.left),
            top: Math.round(rect.top),
          }))
        } catch {
          // Position memory is optional.
        }
      }

      const placeHud = (left, top) => {
        if (hud === null) return
        const rect = hud.getBoundingClientRect()
        const width = rect.width || 140
        const height = rect.height || 34
        const maxLeft = Math.max(4, window.innerWidth - width - 4)
        const maxTop = Math.max(4, window.innerHeight - height - 4)
        const x = Math.min(maxLeft, Math.max(4, left))
        const y = Math.min(maxTop, Math.max(4, top))
        hud.style.left = `${Math.round(x)}px`
        hud.style.top = `${Math.round(y)}px`
        hud.style.right = 'auto'
        hud.style.bottom = 'auto'
        hasPosition = true
      }

      const onResize = () => {
        if (hud === null || !hasPosition) return
        const rect = hud.getBoundingClientRect()
        placeHud(rect.left, rect.top)
      }

      const onHudClick = (event) => {
        if (hud === null) return
        const targetEl = event.target
        if (!(targetEl instanceof Element)) return
        const button = targetEl.closest('button[data-action]')
        if (button === null || !hud.contains(button)) return
        event.preventDefault()
        const action = button.dataset.action
        if (action === 'zoom-in') zoomBy(KEY_FACTOR)
        else if (action === 'zoom-out') zoomBy(1 / KEY_FACTOR)
        else if (action === 'reset') resetZoom()
        if (event.detail > 0) button.blur()
      }

      const onHudPointerEnter = () => {
        if (hud === null) return
        hovering = true
        if (hud.getAttribute('data-visible') === 'true') armHideTimer()
      }

      const onHudPointerLeave = () => {
        hovering = false
        if (hud !== null && hud.getAttribute('data-visible') === 'true') armHideTimer()
      }

      const onHudFocusIn = () => {
        if (hud === null) return
        focusWithin = true
        if (hud.getAttribute('data-visible') === 'true') armHideTimer()
      }

      const onHudFocusOut = (event) => {
        if (hud === null) return
        if (event.relatedTarget instanceof Node && hud.contains(event.relatedTarget)) return
        focusWithin = false
        if (hud.getAttribute('data-visible') === 'true') armHideTimer()
      }

      const onHudPointerDown = (event) => {
        if (hud === null || drag !== null) return
        if (event.pointerType === 'mouse' && event.button !== 0) return
        const targetEl = event.target
        if (targetEl instanceof Element && targetEl.closest('button')) return
        const rect = hud.getBoundingClientRect()
        drag = {
          pointerId: event.pointerId,
          dx: event.clientX - rect.left,
          dy: event.clientY - rect.top,
          width: rect.width,
          height: rect.height,
        }
        hud.setAttribute('data-dragging', 'true')
        try {
          hud.setPointerCapture(event.pointerId)
        } catch {
          // Pointer capture is best-effort.
        }
        armHideTimer()
        event.preventDefault()
      }

      const onHudPointerMove = (event) => {
        if (hud === null || drag === null || event.pointerId !== drag.pointerId) return
        const maxLeft = Math.max(4, window.innerWidth - drag.width - 4)
        const maxTop = Math.max(4, window.innerHeight - drag.height - 4)
        const left = Math.min(maxLeft, Math.max(4, event.clientX - drag.dx))
        const top = Math.min(maxTop, Math.max(4, event.clientY - drag.dy))
        hasPosition = true
        hud.style.left = `${Math.round(left)}px`
        hud.style.top = `${Math.round(top)}px`
        hud.style.right = 'auto'
        hud.style.bottom = 'auto'
      }

      const onHudPointerEnd = (event) => {
        if (hud === null || drag === null) return
        if (event !== undefined && event.pointerId !== undefined && event.pointerId !== drag.pointerId) return
        const pointerId = drag.pointerId
        drag = null
        hud.removeAttribute('data-dragging')
        try {
          if (hud.hasPointerCapture(pointerId)) hud.releasePointerCapture(pointerId)
        } catch {
          // Already released.
        }
        if (event !== undefined && event.type === 'pointerup') {
          hovering = pointerInsideHud(event.clientX, event.clientY)
        } else {
          hovering = false
        }
        saveHudPosition()
        if (hud.getAttribute('data-visible') === 'true') armHideTimer()
      }

      const onHudLostCapture = () => {
        if (hud === null || drag === null) return
        drag = null
        hud.removeAttribute('data-dragging')
        hovering = false
        if (hud.getAttribute('data-visible') === 'true') armHideTimer()
      }

      const buildHud = () => {
        const el = doc.createElement('div')
        el.id = HUD_ID
        el.setAttribute('role', 'group')
        el.setAttribute('aria-label', '对话缩放控制')
        el.setAttribute('data-visible', 'false')

        const grip = doc.createElement('span')
        grip.className = 'grip'
        grip.setAttribute('aria-hidden', 'true')
        grip.title = '拖动调整位置'

        const out = makeButton('zoom-out', '−', '缩小对话正文 10%', '缩小 10%')
        const pct = makeButton('reset', '100%', '当前对话缩放 100%，点击重置为 100%', '点击重置为 100%')
        const inp = makeButton('zoom-in', '+', '放大对话正文 10%', '放大 10%')
        percentButton = pct

        el.append(grip, out, pct, inp)
        el.addEventListener('click', onHudClick)
        el.addEventListener('pointerenter', onHudPointerEnter)
        el.addEventListener('pointerleave', onHudPointerLeave)
        el.addEventListener('pointerdown', onHudPointerDown)
        el.addEventListener('pointermove', onHudPointerMove)
        el.addEventListener('pointerup', onHudPointerEnd)
        el.addEventListener('pointercancel', onHudPointerEnd)
        el.addEventListener('lostpointercapture', onHudLostCapture)
        el.addEventListener('focusin', onHudFocusIn)
        el.addEventListener('focusout', onHudFocusOut)
        return el
      }

      ctx.effect(() => {
        hovering = false
        focusWithin = false
        drag = null
        hasPosition = false
        shownPercent = null
        displayed = target

        style = doc.createElement('style')
        style.id = STYLE_ID
        style.textContent = `
${COLUMN_SELECTOR} {
  zoom: var(${CSS_VAR}, 1);
  /* Keep the physical column width stable while zoomed: the theme's
     max-width is otherwise scaled by zoom too, letting the column grow
     into the right-hand panel area. */
  max-width: calc(var(--dsh-chat-content-width, 100%) / var(${CSS_VAR}, 1)) !important;
}
#${HUD_ID} {
  position: fixed;
  right: 18px;
  bottom: 18px;
  z-index: 2147483647;
  display: flex;
  align-items: center;
  gap: 2px;
  box-sizing: border-box;
  height: 34px;
  padding: 4px 6px;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: rgba(24, 24, 27, 0.86);
  -webkit-backdrop-filter: blur(10px);
  backdrop-filter: blur(10px);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.28), 0 1px 2px rgba(0, 0, 0, 0.2);
  color: #f4f4f5;
  font: 500 12px/1 ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif;
  user-select: none;
  -webkit-user-select: none;
  cursor: grab;
  touch-action: none;
  opacity: 0;
  visibility: hidden;
  pointer-events: none;
  transition: opacity 0.18s ease, visibility 0s linear 0.18s;
}
#${HUD_ID}[data-visible="true"] {
  opacity: 1;
  visibility: visible;
  pointer-events: auto;
  transition: opacity 0.16s ease, visibility 0s;
}
#${HUD_ID}[data-dragging="true"] {
  cursor: grabbing;
}
#${HUD_ID} .grip {
  flex: none;
  width: 16px;
  height: 24px;
  cursor: grab;
  touch-action: none;
  background-image: radial-gradient(circle, rgba(255, 255, 255, 0.62) 1px, transparent 1.2px);
  background-size: 5px 6px;
  background-position: 3px 3px;
  background-repeat: repeat;
}
#${HUD_ID}[data-dragging="true"] .grip {
  cursor: grabbing;
}
#${HUD_ID} button {
  appearance: none;
  -webkit-appearance: none;
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  margin: 0;
  padding: 0;
  border: 0;
  border-radius: 999px;
  background: transparent;
  color: inherit;
  font: inherit;
  line-height: 1;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  transition: background-color 0.12s ease;
}
#${HUD_ID} button:hover {
  background: rgba(255, 255, 255, 0.15);
}
#${HUD_ID} button:active {
  background: rgba(255, 255, 255, 0.25);
}
#${HUD_ID} button:focus-visible {
  outline: 2px solid rgba(255, 255, 255, 0.55);
  outline-offset: 1px;
}
#${HUD_ID} button[data-action="reset"] {
  min-width: 48px;
  padding: 0 6px;
  font-variant-numeric: tabular-nums;
  font-weight: 600;
}
`
        doc.head.appendChild(style)

        hud = buildHud()
        doc.body.appendChild(hud)

        updateHudPercent()
        const saved = readHudPosition()
        if (saved !== null) {
          hasPosition = true
          placeHud(saved.left, saved.top)
        }
        render()
        window.addEventListener('wheel', onWheel, { passive: false, capture: true })
        window.addEventListener('resize', onResize, { passive: true })
        if (target !== 1) touchActivity()

        return () => {
          window.removeEventListener('wheel', onWheel, { capture: true })
          window.removeEventListener('resize', onResize)
          window.clearTimeout(hideTimer)
          hideTimer = 0
          if (persistTimer !== 0) {
            window.clearTimeout(persistTimer)
            persistTimer = 0
            writeZoom(target)
          }
          if (rafId !== 0) {
            window.cancelAnimationFrame(rafId)
            rafId = 0
          }
          lastFrameTime = 0
          if (hud !== null) hud.remove()
          hud = null
          percentButton = null
          shownPercent = null
          hovering = false
          focusWithin = false
          drag = null
          hasPosition = false
          if (style !== null) style.remove()
          style = null
          root.style.removeProperty(CSS_VAR)
        }
      }, 'chat-zoom: transcript zoom, HUD and gestures')

      ctx.inject(['shortcuts'], (scope) => {
        // Web Linux only admits a tiny browser-safe set of combinations; leave it unbound by default
        // (the command is still listed in Settings → Shortcuts and can be assigned there).
        const profiles = ['desktop:macos', 'desktop:windows', 'desktop:linux', 'web:macos', 'web:windows']
        const defaults = (code, modifiers) => {
          const result = {}
          for (const profile of profiles) result[profile] = { code, modifiers }
          return result
        }
        const commands = [
          {
            id: 'chatZoom.in',
            label: () => '放大对话正文 (+10%)',
            aliases: ['Zoom In Conversation', 'Zoom In Chat'],
            code: 'Equal',
            modifiers: ['primary', 'alt'],
            run: () => zoomBy(KEY_FACTOR),
          },
          {
            id: 'chatZoom.out',
            label: () => '缩小对话正文 (-10%)',
            aliases: ['Zoom Out Conversation', 'Zoom Out Chat'],
            code: 'Minus',
            modifiers: ['primary', 'alt'],
            run: () => zoomBy(1 / KEY_FACTOR),
          },
          {
            id: 'chatZoom.reset',
            label: () => '重置对话缩放为 100%',
            aliases: ['Reset Conversation Zoom to 100%', 'Reset Chat Zoom', 'Zoom to 100%'],
            code: 'Digit0',
            // On the desktop app Cmd/Ctrl+0 is the familiar "reset zoom" shortcut.
            // Browsers reserve that single-modifier combo, so the web shell uses
            // Cmd/Ctrl+Alt+0, which the shortcut service accepts for web runtime.
            defaults: {
              'desktop:macos': { code: 'Digit0', modifiers: ['primary'] },
              'desktop:windows': { code: 'Digit0', modifiers: ['primary'] },
              'desktop:linux': { code: 'Digit0', modifiers: ['primary'] },
              'web:macos': { code: 'Digit0', modifiers: ['primary', 'alt'] },
              'web:windows': { code: 'Digit0', modifiers: ['primary', 'alt'] },
            },
            run: () => resetZoom(),
          },
        ]
        for (const command of commands) {
          scope.effect(() => {
            try {
              return scope.shortcuts.register({
                id: command.id,
                label: command.label,
                aliases: command.aliases,
                defaults: command.defaults ?? defaults(command.code, command.modifiers),
                regions: ['page', 'editable', 'terminal'],
                modals: [],
                resolve: () => ({ status: 'handled', run: command.run }),
              })
            } catch (error) {
              console.warn('[chat-zoom] failed to register shortcut', command.id, error)
              return () => {}
            }
          }, `chat-zoom: shortcut ${command.id}`)
        }
      })
    }

    return { apply }
  },
})
