window.__ModuleLoader__.load({
  id: '@local/dsh-chat-zoom',
  factory() {
    const STORAGE_KEY = 'dsh.chat-zoom.v1'
    const CSS_VAR = '--dsh-chat-zoom'
    const STYLE_ID = 'dsh-chat-zoom-style'
    const HUD_ID = 'dsh-chat-zoom-hud'
    const MIN = 0.5
    const MAX = 3
    const STEP = 0.05
    const WHEEL_SENSITIVITY = 0.0015
    const KEY_FACTOR = 1.1
    const HUD_LIFETIME = 1200
    const COLUMN_SELECTOR = '[data-chat-flow]:not([data-step-process-content])'
    const CHAT_REGION_SELECTOR = '[data-slot="main.conversation"], [data-conversation-scroll]'
    const COMPOSER_SELECTOR = '[data-slot="conversation.composer"]'

    const clamp = (value) => Math.min(MAX, Math.max(MIN, value))
    const snap = (value) => Number((Math.round(clamp(value) / STEP) * STEP).toFixed(2))
    const percent = (zoom) => `${Math.round(zoom * 100)}%`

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
        window.localStorage.setItem(STORAGE_KEY, String(zoom))
      } catch {
        // Storage may be unavailable (private mode); zoom still works in memory.
      }
    }

    function apply(ctx) {
      const doc = document
      let zoom = snap(readZoom())
      let rawZoom = zoom
      let style = null
      let hud = null
      let hudTimer = 0
      let hideTimer = 0

      const render = () => {
        doc.documentElement.style.setProperty(CSS_VAR, String(zoom))
      }

      const showHud = (text) => {
        if (hud === null) return
        hud.textContent = text
        hud.style.opacity = '1'
        window.clearTimeout(hideTimer)
        hideTimer = window.setTimeout(() => {
          if (hud !== null) hud.style.opacity = '0'
        }, HUD_LIFETIME)
      }

      const commit = (next, label) => {
        const value = snap(next)
        rawZoom = value
        if (value !== zoom) {
          zoom = value
          render()
          writeZoom(zoom)
        }
        if (label !== undefined) showHud(label)
      }

      const zoomBy = (factor) => {
        commit(zoom * factor, `对话缩放 ${percent(snap(zoom * factor))}`)
      }

      const resetZoom = () => {
        commit(1, `对话缩放已重置 ${percent(1)}`)
      }

      const inChat = (target) => {
        if (!(target instanceof Element)) return false
        if (target.closest(COMPOSER_SELECTOR)) return false
        return Boolean(target.closest(CHAT_REGION_SELECTOR))
      }

      const onWheel = (event) => {
        if (!(event.ctrlKey || event.metaKey)) return
        if (!inChat(event.target)) return
        if (event.deltaY === 0) return
        event.preventDefault()
        const delta = event.deltaMode === 1 ? event.deltaY * 16 : event.deltaMode === 2 ? event.deltaY * 100 : event.deltaY
        rawZoom = clamp(rawZoom * Math.exp(-delta * WHEEL_SENSITIVITY))
        const value = snap(rawZoom)
        if (value !== zoom) {
          zoom = value
          render()
          writeZoom(zoom)
        }
        showHud(`对话缩放 ${percent(zoom)}`)
        window.clearTimeout(hudTimer)
        hudTimer = window.setTimeout(() => {
          rawZoom = zoom
        }, 200)
      }

      ctx.effect(() => {
        style = doc.createElement('style')
        style.id = STYLE_ID
        style.textContent = `${COLUMN_SELECTOR} { zoom: var(${CSS_VAR}, 1); }`
        doc.head.appendChild(style)

        hud = doc.createElement('div')
        hud.id = HUD_ID
        hud.setAttribute('role', 'status')
        hud.setAttribute('aria-live', 'polite')
        Object.assign(hud.style, {
          position: 'fixed',
          right: '18px',
          bottom: '18px',
          zIndex: '2147483647',
          padding: '8px 12px',
          borderRadius: '999px',
          background: 'rgba(17, 24, 39, 0.86)',
          color: '#ffffff',
          font: '500 12px/1.2 system-ui, -apple-system, "Segoe UI", sans-serif',
          boxShadow: '0 4px 16px rgba(0, 0, 0, 0.18)',
          pointerEvents: 'none',
          opacity: '0',
          transition: 'opacity 0.15s ease',
          whiteSpace: 'nowrap',
        })
        doc.body.appendChild(hud)

        render()
        window.addEventListener('wheel', onWheel, { passive: false, capture: true })

        return () => {
          window.removeEventListener('wheel', onWheel, { capture: true })
          window.clearTimeout(hudTimer)
          window.clearTimeout(hideTimer)
          if (style !== null) style.remove()
          if (hud !== null) hud.remove()
          style = null
          hud = null
          doc.documentElement.style.removeProperty(CSS_VAR)
        }
      }, 'chat-zoom: transcript zoom and gestures')

      ctx.inject(['shortcuts'], (scope) => {
        // Web Linux only admits a tiny browser-safe set of combinations; leave it unbound by default
        // (the command is still listed in Settings → Shortcuts and can be assigned there).
        const profiles = ['desktop:macos', 'desktop:windows', 'desktop:linux', 'web:macos', 'web:windows']
        const defaults = (code) => {
          const result = {}
          for (const profile of profiles) result[profile] = { code, modifiers: ['primary', 'alt'] }
          return result
        }
        const commands = [
          {
            id: 'chatZoom.in',
            label: () => '放大对话正文',
            aliases: ['Zoom In Conversation', 'Zoom In Chat'],
            code: 'Equal',
            run: () => zoomBy(KEY_FACTOR),
          },
          {
            id: 'chatZoom.out',
            label: () => '缩小对话正文',
            aliases: ['Zoom Out Conversation', 'Zoom Out Chat'],
            code: 'Minus',
            run: () => zoomBy(1 / KEY_FACTOR),
          },
          {
            id: 'chatZoom.reset',
            label: () => '重置对话缩放',
            aliases: ['Reset Conversation Zoom', 'Reset Chat Zoom'],
            code: 'Digit0',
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
                defaults: defaults(command.code),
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
