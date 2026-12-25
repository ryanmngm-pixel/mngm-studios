const EMPTY = {
  name: 'Enter your name so we know who to reply to.',
  email: 'Enter your email address so we can reply.',
  message: 'Tell us a little about the project.',
}
export function check(values) {
  const problems = {}
  for (const field in EMPTY) if (!values[field]?.trim()) problems[field] = EMPTY[field]
  if (!problems.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim())) problems.email = 'That email address looks incomplete. Check for a typo.'
  return problems
}
export function startForm(form, done, again) {
  const mark = (field, text) => {
    const note = document.getElementById('p-' + field)
    note.textContent = text ?? ''
    note.hidden = !text
    if (text) form.elements[field].setAttribute('aria-invalid', 'true')
    else form.elements[field].removeAttribute('aria-invalid')
  }
  form.addEventListener('input', (e) => e.target.name in EMPTY && mark(e.target.name))
  const button = form.querySelector('[type=submit]'), failed = document.getElementById('failed')
  form.addEventListener('submit', async (e) => {
    e.preventDefault()
    if (button.disabled) return
    const values = Object.fromEntries(new FormData(form)), problems = check(values)
    for (const field in EMPTY) mark(field, problems[field])
    const first = Object.keys(EMPTY).find((field) => problems[field])
    if (first) return form.elements[first].focus()
    if (!/(^|\.)mngmstudios\.com$/.test(location.hostname)) { failed.textContent = 'This is a preview, so nothing was sent. The form on mngmstudios.com works.'; failed.hidden = false; return }
    if (values.plan) values.plan = form.elements.plan.selectedOptions[0].text
    button.disabled = true
    button.textContent = 'Sending…'
    failed.hidden = true
    try {
      const response = await fetch('/api/contact', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(values) })
      const result = await response.json().catch(() => null)
      if (!response.ok || result?.success !== true) throw new Error(result?.error || 'We couldn’t send your message. Please try again shortly.')
      form.reset()
      form.hidden = true
      done.hidden = false
      done.focus()
    } catch (problem) {
      failed.textContent = problem instanceof TypeError ? 'We couldn’t reach the server. Check your connection and try again. Everything you typed is still here.' : problem.message
      failed.hidden = false
    } finally {
      button.disabled = false
      button.textContent = 'Send message'
    }
  })
  again.addEventListener('click', () => { done.hidden = true; form.hidden = false; form.elements.business.focus() })
}
