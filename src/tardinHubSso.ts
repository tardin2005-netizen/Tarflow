import { signInWithCustomToken, type Auth } from 'firebase/auth'

const hub = 'https://tardin-hub.web.app'
const proofPattern = /^[A-Za-z0-9_-]{43}$/
const encode = (value: Uint8Array) => btoa(String.fromCharCode(...value)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')

export async function signInFromTardinHub(auth: Auth, app: 'tarflow' | 'formcraft') {
  const url = new URL(window.location.href)
  const parent = window.opener
  if (url.searchParams.get('tardin-sso') !== '1' || !parent) return
  url.searchParams.delete('tardin-sso')
  window.history.replaceState(null, '', url)
  const verifier = encode(crypto.getRandomValues(new Uint8Array(32)))
  const state = encode(crypto.getRandomValues(new Uint8Array(32)))
  const challenge = encode(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))))

  const code = await new Promise<string | undefined>(resolve => {
    const timeout = window.setTimeout(() => {
      window.removeEventListener('message', receive)
      resolve(undefined)
    }, 20000)
    function receive(event: MessageEvent) {
      if (event.source !== parent || event.origin !== hub) return
      const answer = event.data
      if (answer?.type !== 'tardin-sso:code' || answer.app !== app || answer.state !== state ||
          typeof answer.code !== 'string' || !proofPattern.test(answer.code)) return
      window.clearTimeout(timeout)
      window.removeEventListener('message', receive)
      resolve(answer.code)
    }
    window.addEventListener('message', receive)
    parent.postMessage({ type: 'tardin-sso:ready', app, state, challenge }, hub)
  })

  let result = 'failed'
  try {
    if (!code) return
    const response = await fetch(hub + '/api/sso/exchange', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ target: app, state, verifier, code }),
      signal: AbortSignal.timeout(12000),
    })
    if (!response.ok) return
    const { uid, signInToken } = await response.json()
    if (typeof uid !== 'string' || typeof signInToken !== 'string') return
    await auth.authStateReady()
    // Keep a different account already in use in this application.
    if (auth.currentUser && auth.currentUser.uid !== uid) return
    if (!auth.currentUser) await signInWithCustomToken(auth, signInToken)
    result = 'ok'
  } finally {
    parent.postMessage({ type: 'tardin-sso:result', app, state, result }, hub)
    window.opener = null
  }
}
