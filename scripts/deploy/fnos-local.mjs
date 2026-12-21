// fnOS local Docker Compose baseline (deploy/fnos-local/). The files are a small,
// operator-facing compose project rather than a store template, so the checker
// validates the local image pin, bind mount, health check and .env example.

import { checkShared, isMap, readText, ROOT } from './common.mjs'
import { parseYaml, YAML_COMPOSE } from './yaml.mjs'

export const TEMPLATE = 'deploy/fnos-local/docker-compose.yml'
export const ENV_EXAMPLE = 'deploy/fnos-local/.env.example'

const SERVICE_KEYS = ['image', 'container_name', 'restart', 'ports', 'env_file', 'environment', 'volumes', 'healthcheck']
const LOCAL_HELPERS = new Set(['OPENTODO_HOST_PORT', 'OPENTODO_IMAGE'])

export function parseEnv(text) {
  const values = new Map()
  if (text === null) return values
  for (const [index, line] of text.split('\n').entries()) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    const match = /^([A-Z][A-Z0-9_]*)=(.*)$/.exec(trimmed)
    if (!match) throw new Error(`line ${index + 1}: expected NAME=value`)
    if (values.has(match[1])) throw new Error(`line ${index + 1}: ${match[1]} appears twice`)
    values.set(match[1], match[2])
  }
  return values
}

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)

export function checkTemplate(text, envText, ctx) {
  if (text === null) return [`${TEMPLATE} is missing`]
  const errors = []
  if (!text.endsWith('\n')) errors.push('the compose file must end with a newline')
  let doc
  try {
    doc = parseYaml(text, YAML_COMPOSE)
  } catch (e) {
    return [...errors, `the compose file is not in the supported YAML subset: ${e.message}`]
  }
  if (!isMap(doc) || Object.keys(doc).join() !== 'services') return [...errors, 'the compose file must have only services']
  const services = doc.services
  if (!isMap(services) || Object.keys(services).join() !== 'opentodo') return [...errors, 'the compose file must have one service named opentodo']
  const service = services.opentodo
  for (const key of Object.keys(service)) if (!SERVICE_KEYS.includes(key)) errors.push(`service: unexpected key "${key}"`)
  for (const key of SERVICE_KEYS) if (service[key] === undefined) errors.push(`service: "${key}" is required`)
  if (service.container_name !== 'opentodo-local') errors.push('container_name must be opentodo-local')
  if (service.restart !== 'unless-stopped') errors.push('restart must be unless-stopped')

  const imageMatch = /^\$\{OPENTODO_IMAGE:-([^}]+)\}$/.exec(service.image ?? '')
  const image = imageMatch?.[1] ?? null
  if (!imageMatch) errors.push('image must default through OPENTODO_IMAGE')

  if (!same(service.ports, ['${OPENTODO_HOST_PORT:-8085}:8080'])) errors.push('ports must be ${OPENTODO_HOST_PORT:-8085}:8080')
  if (!same(service.env_file, ['.env'])) errors.push('env_file must load .env')
  if (!same(service.environment, { OPENTODO_ADDR: ':8080', OPENTODO_DATA_DIR: '/data' })) errors.push('environment must set the address and /data directory')
  if (!same(service.volumes, ['./data:/data'])) errors.push('volumes must bind ./data to /data')
  if (!isMap(service.healthcheck) || !same(service.healthcheck.test, ['CMD', ...ctx.facts.healthcheck])) {
    errors.push(`healthcheck.test must be ${JSON.stringify(['CMD', ...ctx.facts.healthcheck])}`)
  }

  let env
  try {
    env = parseEnv(envText)
  } catch (e) {
    errors.push(`${ENV_EXAMPLE}: ${e.message}`)
    env = new Map()
  }
  const variables = new Map()
  for (const [name, value] of env) {
    if (LOCAL_HELPERS.has(name)) continue
    if (!ctx.configVars.has(name)) errors.push(`${ENV_EXAMPLE}: ${name} is not read by internal/config`)
    else variables.set(name, { default: value, required: false })
  }
  errors.push(...checkShared({ image, port: '8080', dataTarget: '/data', variables, policy: 'release' }, ctx))
  return [...new Set(errors)]
}

export function check(ctx, root = ROOT) {
  return checkTemplate(readText(TEMPLATE, root), readText(ENV_EXAMPLE, root), ctx)
}

export const summary = 'local Compose image pin, .env example, port 8080, ./data bind mount and exec-form health check'
