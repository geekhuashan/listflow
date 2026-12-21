import assert from 'node:assert/strict'
import { test } from 'node:test'
import { checkTemplate, ENV_EXAMPLE, TEMPLATE } from './fnos-local.mjs'
import { configVariables, loadFacts, readText } from './common.mjs'

const facts = loadFacts()
const ctx = { facts, configVars: configVariables(), changelog: readText('CHANGELOG.md') }
const template = readText(TEMPLATE)
const env = readText(ENV_EXAMPLE)

test('fnOS local Compose template passes', () => {
  assert.deepEqual(checkTemplate(template, env, ctx), [])
})

test('fnOS local template keeps the data bind mount', () => {
  assert.match(checkTemplate(template.replace('./data:/data', './data:/config'), env, ctx).join('\n'), /bind \.\/data to \/data/)
})

test('fnOS local env example offers the essential settings', () => {
  const problems = checkTemplate(template, env.replace('OPENTODO_ALLOW_SIGNUP=false\n', ''), ctx)
  assert.match(problems.join('\n'), /OPENTODO_ALLOW_SIGNUP must be offered/)
})
