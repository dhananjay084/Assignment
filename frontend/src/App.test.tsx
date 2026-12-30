import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import toast from 'react-hot-toast'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import App from './App'
import type { Lead } from './api'

const asha: Lead = {
  id: 1,
  name: 'Asha Rao',
  email: 'asha@example.com',
  phone: '+919876543210',
  status: 'new',
  createdAt: '2026-01-05T10:00:00Z',
}

const fetchMock = vi.fn<typeof fetch>()

function json(body: unknown, status = 200) {
  return Promise.resolve(new Response(JSON.stringify(body), { status }))
}

function listOf(leads: Lead[], total = leads.length) {
  return json({ leads, total, page: 1, limit: 10 })
}

function urls() {
  return fetchMock.mock.calls.map(([url]) => String(url))
}

// jsdom doesn't implement these
window.matchMedia = () => ({ matches: true }) as MediaQueryList
HTMLDialogElement.prototype.showModal = function () {
  this.open = true
}
HTMLDialogElement.prototype.close = function () {
  this.open = false
}

beforeEach(() => {
  fetchMock.mockReset()
  fetchMock.mockImplementation(() => listOf([asha]))
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  cleanup()
  toast.remove()
})

test('lists leads', async () => {
  render(<App />)
  await screen.findByText('Asha Rao')
  screen.getByRole('heading', { name: '1 lead' })
})

test('shows an empty state', async () => {
  fetchMock.mockImplementation(() => listOf([]))
  render(<App />)
  await screen.findByText(/No leads yet/)
})

test('typing a search sends one request', async () => {
  render(<App />)
  await screen.findByText('Asha Rao')
  await userEvent.type(screen.getByLabelText('Search leads'), 'asha')

  await waitFor(() => expect(urls()).toContain('/api/leads?page=1&q=asha'))
  expect(urls()).toHaveLength(2)
})

test('filtering goes back to the first page', async () => {
  fetchMock.mockImplementation(() => listOf([asha], 25))
  render(<App />)
  await userEvent.click(await screen.findByRole('button', { name: 'Next' }))
  await waitFor(() => expect(urls()).toContain('/api/leads?page=2'))

  await userEvent.click(screen.getByRole('button', { name: 'Won' }))
  await waitFor(() => expect(urls()).toContain('/api/leads?page=1&status=won'))
})

test('steps back when the current page has become empty', async () => {
  fetchMock.mockImplementation((url) =>
    String(url).includes('page=2') ? listOf([], 10) : listOf([asha], 11),
  )
  render(<App />)
  await userEvent.click(await screen.findByRole('button', { name: 'Next' }))
  await waitFor(() => expect(urls().slice(-2)).toEqual(['/api/leads?page=2', '/api/leads?page=1']))
  await screen.findByText('Asha Rao')
})

test('changes the status of a lead', async () => {
  let current = asha
  fetchMock.mockImplementation((_url, options) => {
    if (options?.method === 'PATCH') {
      current = { ...asha, ...JSON.parse(String(options.body)) }
      return json(current)
    }
    return listOf([current])
  })
  render(<App />)

  const select = await screen.findByLabelText<HTMLSelectElement>('Status of Asha Rao')
  await userEvent.selectOptions(select, 'won')
  await waitFor(() => expect(select.value).toBe('won'))
  expect(urls()).toContain('/api/leads/1/status')
  screen.getByText('Asha Rao moved to Won')
})

test('says so when a status change fails', async () => {
  fetchMock.mockImplementation((_url, options) =>
    options?.method === 'PATCH' ? json({ error: 'boom' }, 500) : listOf([asha]),
  )
  render(<App />)

  const select = await screen.findByLabelText<HTMLSelectElement>('Status of Asha Rao')
  await userEvent.selectOptions(select, 'won')
  await screen.findByText('Could not update Asha Rao')
  expect(select.value).toBe('new')
})

test('submits the form and clears it', async () => {
  fetchMock.mockImplementation((_url, options) =>
    options?.method === 'POST' ? json(asha, 201) : listOf([asha]),
  )
  render(<App />)
  await userEvent.click(screen.getByRole('button', { name: 'New lead' }))
  const name = screen.getByLabelText<HTMLInputElement>('Name')
  await userEvent.type(name, 'Asha Rao')
  await userEvent.type(screen.getByLabelText('Email'), 'asha@example.com')
  await userEvent.type(screen.getByLabelText('Phone'), '9876543210')
  await userEvent.click(screen.getByRole('button', { name: 'Add lead' }))

  await waitFor(() => expect(name.value).toBe(''))
  await screen.findByText('Asha Rao was added')
  expect(screen.queryByRole('dialog')).toBeNull()
  const post = fetchMock.mock.calls.find(([, options]) => options?.method === 'POST')
  expect(JSON.parse(String(post?.[1]?.body))).toEqual({
    name: 'Asha Rao',
    email: 'asha@example.com',
    phone: '9876543210',
    status: 'new',
  })
})

test('shows field errors from the API and keeps the input', async () => {
  fetchMock.mockImplementation((_url, options) =>
    options?.method === 'POST'
      ? json({ error: 'please check the form', fields: { email: 'Enter a valid email' } }, 422)
      : listOf([]),
  )
  render(<App />)
  await userEvent.click(screen.getByRole('button', { name: 'New lead' }))
  const email = screen.getByLabelText<HTMLInputElement>('Email')
  await userEvent.type(email, 'nope')
  await userEvent.click(screen.getByRole('button', { name: 'Add lead' }))

  // once under the field, once in the toast
  await waitFor(() => expect(screen.getAllByText('Enter a valid email')).toHaveLength(2))
  expect(email.value).toBe('nope')

  await userEvent.type(email, '@example.com')
  expect(email.getAttribute('aria-invalid')).toBe('false')
  screen.getByRole('dialog')
})

test('shows an error when loading fails', async () => {
  fetchMock.mockImplementation(() => json({ error: 'boom' }, 500))
  render(<App />)
  await screen.findByRole('button', { name: 'Retry' })
  screen.getByText('Could not load leads')
})
