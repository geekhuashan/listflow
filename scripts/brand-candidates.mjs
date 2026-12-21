import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const OUTPUT_DIR = join(ROOT, 'docs/brand-candidates')

const candidates = [
  {
    id: 'taskline',
    name: 'Taskline',
    Chinese: '任务线',
    direction: '清晰、紧凑的任务清单，适合 Todoist 风格的日常工作台。',
    palette: ['#4F46E5', '#F97316', '#FFFFFF'],
    svg: `
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" role="img" aria-labelledby="title desc">
        <title id="title">Taskline</title>
        <desc id="desc">A task list with a coral completion check</desc>
        <rect width="256" height="256" rx="58" fill="#4F46E5"/>
        <rect x="48" y="42" width="160" height="172" rx="28" fill="#FFFFFF"/>
        <path d="M78 89h52M78 128h52M78 167h52" stroke="#A5B4FC" stroke-width="12" stroke-linecap="round"/>
        <path d="m153 88 14 14 28-31M153 127l14 14 28-31M153 166l14 14 28-31" fill="none" stroke="#F97316" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>`,
  },
  {
    id: 'ticknest',
    name: 'Ticknest',
    Chinese: '勾选巢',
    direction: '用圆角容器收拢任务，感觉更亲和，适合个人计划和家庭清单。',
    palette: ['#0F766E', '#F59E0B', '#FFF7ED'],
    svg: `
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" role="img" aria-labelledby="title desc">
        <title id="title">Ticknest</title>
        <desc id="desc">A checklist inside a rounded nest shape</desc>
        <rect width="256" height="256" rx="58" fill="#FFF7ED"/>
        <path d="M40 118c0-44 36-78 80-78h16c44 0 80 34 80 78v28c0 44-36 78-80 78h-16c-44 0-80-34-80-78z" fill="#0F766E"/>
        <path d="M81 101h86M81 130h52M81 159h86" stroke="#99F6E4" stroke-width="11" stroke-linecap="round"/>
        <circle cx="178" cy="130" r="28" fill="#F59E0B"/>
        <path d="m165 130 9 9 18-20" fill="none" stroke="#FFFFFF" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>`,
  },
  {
    id: 'planmark',
    name: 'Planmark',
    Chinese: '计划标记',
    direction: '日历页与完成勾结合，直接表达计划、日期和任务。',
    palette: ['#6D28D9', '#EC4899', '#FFFFFF'],
    svg: `
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" role="img" aria-labelledby="title desc">
        <title id="title">Planmark</title>
        <desc id="desc">A calendar page with a completed task</desc>
        <rect width="256" height="256" rx="58" fill="#6D28D9"/>
        <rect x="46" y="58" width="164" height="152" rx="23" fill="#FFFFFF"/>
        <path d="M46 95h164" stroke="#DDD6FE" stroke-width="12"/>
        <path d="M80 43v32M176 43v32" stroke="#FFFFFF" stroke-width="15" stroke-linecap="round"/>
        <path d="M75 133h50M75 169h50" stroke="#C4B5FD" stroke-width="11" stroke-linecap="round"/>
        <circle cx="168" cy="151" r="29" fill="#EC4899"/>
        <path d="m155 151 9 9 19-22" fill="none" stroke="#FFFFFF" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>`,
  },
  {
    id: 'listflow',
    name: 'Listflow',
    Chinese: '清单流',
    direction: '三条任务卡片沿着一条顺滑的完成路径展开，适合突出快速处理和自动化。',
    palette: ['#0369A1', '#14B8A6', '#E0F2FE'],
    svg: `
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" role="img" aria-labelledby="title desc">
        <title id="title">Listflow</title>
        <desc id="desc">Task rows flowing into a completion mark</desc>
        <rect width="256" height="256" rx="58" fill="#E0F2FE"/>
        <path d="M45 69h115M45 113h91M45 157h64" stroke="#0369A1" stroke-width="18" stroke-linecap="round"/>
        <path d="M140 190c22 0 36-6 46-22 8-13 14-28 25-42" fill="none" stroke="#14B8A6" stroke-width="13" stroke-linecap="round"/>
        <path d="m184 124 27 2-9 25" fill="none" stroke="#14B8A6" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/>
        <circle cx="184" cy="190" r="34" fill="#0369A1"/>
        <path d="m169 190 11 11 22-25" fill="none" stroke="#FFFFFF" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>`,
  },
  {
    id: 'doneboard',
    name: 'Doneboard',
    Chinese: '完成板',
    direction: '简化看板结构，把任务从待处理推进到完成，适合项目和团队协作。',
    palette: ['#172554', '#E11D48', '#FDE68A'],
    svg: `
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" role="img" aria-labelledby="title desc">
        <title id="title">Doneboard</title>
        <desc id="desc">A simple task board with a central completed card</desc>
        <rect width="256" height="256" rx="58" fill="#172554"/>
        <rect x="40" y="52" width="176" height="152" rx="22" fill="#1E3A8A"/>
        <path d="M98 52v152M158 52v152" stroke="#334E9B" stroke-width="8"/>
        <rect x="54" y="73" width="29" height="20" rx="8" fill="#FDE68A"/>
        <rect x="112" y="73" width="29" height="20" rx="8" fill="#E11D48"/>
        <rect x="172" y="73" width="29" height="20" rx="8" fill="#FDE68A"/>
        <rect x="108" y="113" width="42" height="55" rx="14" fill="#E11D48"/>
        <path d="m118 140 10 10 20-23" fill="none" stroke="#FFFFFF" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M54 183h29M172 183h29" stroke="#93C5FD" stroke-width="9" stroke-linecap="round"/>
      </svg>`,
  },
]

const styles = `
  :root { color-scheme: light; font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; background: #f6f7fb; color: #172033; }
  * { box-sizing: border-box; }
  body { margin: 0; padding: 40px; }
  main { max-width: 1320px; margin: 0 auto; }
  header { display: flex; align-items: end; justify-content: space-between; gap: 32px; margin-bottom: 28px; }
  h1 { margin: 0; font-size: 30px; letter-spacing: -0.04em; }
  header p { max-width: 560px; margin: 8px 0 0; color: #667085; line-height: 1.55; }
  .notice { padding: 10px 14px; border: 1px solid #e6e8ef; border-radius: 12px; background: #fff; color: #667085; font-size: 13px; white-space: nowrap; }
  .grid { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 16px; }
  .card { display: flex; min-width: 0; flex-direction: column; overflow: hidden; border: 1px solid #e5e7eb; border-radius: 20px; background: #fff; box-shadow: 0 12px 32px rgba(15, 23, 42, 0.06); }
  .hero { display: grid; place-items: center; min-height: 272px; padding: 28px; background: linear-gradient(145deg, #fbfcff, #f1f3f8); }
  .hero svg { width: min(100%, 190px); height: auto; filter: drop-shadow(0 18px 20px rgba(15, 23, 42, 0.14)); }
  .body { padding: 18px 18px 20px; }
  h2 { margin: 0; font-size: 21px; letter-spacing: -0.03em; }
  .cn { margin: 3px 0 13px; color: #667085; font-size: 13px; }
  .direction { min-height: 66px; margin: 0 0 16px; color: #475467; font-size: 13px; line-height: 1.55; }
  .palette { display: flex; align-items: center; gap: 7px; }
  .swatch { width: 18px; height: 18px; border: 1px solid rgba(15, 23, 42, 0.1); border-radius: 50%; }
  .previews { display: flex; align-items: end; gap: 16px; margin-top: 18px; padding-top: 15px; border-top: 1px solid #eef0f4; }
  .preview { display: grid; gap: 5px; justify-items: center; color: #98a2b3; font-size: 10px; }
  .preview img { display: block; width: 64px; height: 64px; }
  .preview.small img { width: 28px; height: 28px; }
  .preview.large img { width: 96px; height: 96px; }
  .lockup { display: flex; align-items: center; gap: 10px; margin-top: 16px; padding: 12px; border-radius: 12px; background: #f8fafc; }
  .lockup img { width: 32px; height: 32px; }
  .lockup strong { font-size: 15px; }
  footer { margin-top: 22px; color: #98a2b3; font-size: 12px; }
  @media (max-width: 1100px) { .grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
  @media (max-width: 640px) { body { padding: 20px; } header { display: block; } .notice { display: inline-block; margin-top: 16px; white-space: normal; } .grid { grid-template-columns: 1fr; } }
`

function dataUri(svg) {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.trim())}`
}

function previewHtml() {
  const cards = candidates.map((candidate, index) => {
    const swatches = candidate.palette.map((colour) => `<span class="swatch" style="background:${colour}" title="${colour}"></span>`).join('')
    const src = dataUri(candidate.svg)
    return `
      <article class="card">
        <div class="hero">${candidate.svg}</div>
        <div class="body">
          <h2>${index + 1}. ${candidate.name}</h2>
          <p class="cn">${candidate.Chinese}</p>
          <p class="direction">${candidate.direction}</p>
          <div class="palette" aria-label="${candidate.name} palette">${swatches}</div>
          <div class="previews">
            <div class="preview small"><img src="${src}" alt="${candidate.name} 16 pixel preview"><span>16 px</span></div>
            <div class="preview"><img src="${src}" alt="${candidate.name} 64 pixel preview"><span>64 px</span></div>
            <div class="preview large"><img src="${src}" alt="${candidate.name} 256 pixel preview"><span>256 px</span></div>
          </div>
          <div class="lockup"><img src="${src}" alt=""><strong>${candidate.name}</strong></div>
        </div>
      </article>`
  }).join('')
  return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>OpenTodo logo candidates</title><style>${styles}</style></head><body><main><header><div><h1>5 个 Todo 应用品牌候选</h1><p>每个候选都保留任务、清单、日期或完成状态的视觉线索，先用于比较方向。正式 TodoGarden 品牌资源暂不改变。</p></div><div class="notice">候选预览 · 不会替换当前线上资源</div></header><section class="grid">${cards}</section><footer>候选图形由 OpenTodo 项目生成。最终选定后，再把选中的 SVG 接入正式品牌生成链。</footer></main></body></html>`
}

mkdirSync(OUTPUT_DIR, { recursive: true })
for (const candidate of candidates) {
  writeFileSync(join(OUTPUT_DIR, `${candidate.id}.svg`), `<!-- Candidate logo for ${candidate.name}. Not part of the active brand. -->\n${candidate.svg.trim()}\n`)
}
writeFileSync(join(OUTPUT_DIR, 'index.html'), previewHtml())
writeFileSync(join(OUTPUT_DIR, 'README.md'), `# Logo and name candidates\n\nThese files are previews only. The active TodoGarden source remains \`web/src/ui/icons/brand.svg\`. Choose one candidate before changing the formal web, PWA, iPhone, Android, extension, deployment and brand-kit assets.\n\n| # | Name | Chinese cue | Direction |\n|---:|---|---|---|\n${candidates.map((candidate, index) => `| ${index + 1} | **${candidate.name}** | ${candidate.Chinese} | ${candidate.direction} |`).join('\n')}\n\nOpen \`index.html\` locally for the comparison page. The 16 px, 64 px and 256 px previews are included to expose small-size legibility.\n\nThe names are creative candidates only. Domain, package, repository and trademark availability should be checked after a candidate is selected.\n`)
console.log(`wrote ${candidates.length} candidate SVGs and docs/brand-candidates/index.html`)
