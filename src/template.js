import { REQUIRED_HEADERS } from './csv.js'

export const TEMPLATE_HEADERS = [
  ...REQUIRED_HEADERS,
  'source',
  'contact_id',
]

export const AUDIENCE_TEMPLATE_CSV =
  TEMPLATE_HEADERS.join(',') +
  '\n' +
  'taylor.morgan@example.test,Taylor,yes,bridge,event,SYN-0001\n'
