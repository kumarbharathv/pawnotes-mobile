const SECTION_KEYS = [
  { key: 'visit_summary', label: 'VISIT SUMMARY' },
  { key: 'health_behavior', label: 'HEALTH & BEHAVIOR' },
  { key: 'what_we_did', label: 'WHAT WE DID' },
  { key: 'notes_for_owner', label: 'NOTES FOR OWNER' },
]

function decodeEntities(value) {
  return value
    .replace(/&amp;/g, '&')
    .replace(/&nbsp;/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
}

function textFromHtml(value = '') {
  return decodeEntities(
    value
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/p>/gi, '\n')
      .replace(/<[^>]+>/g, '')
      .replace(/[ \t]+\n/g, '\n')
      .trim()
  )
}

export function parseSections(html = '') {
  const sections = SECTION_KEYS.reduce((acc, section) => ({ ...acc, [section.key]: '' }), {})
  if (!html) return sections

  const compact = html.replace(/\s+/g, ' ')
  SECTION_KEYS.forEach((section, index) => {
    const labelPattern = section.label.replace('&', '(?:&|&amp;)').replace(/\s+/g, '\\s*')
    const next = SECTION_KEYS[index + 1]
    const nextLabel = next?.label.replace('&', '(?:&|&amp;)').replace(/\s+/g, '\\s*')
    const endPattern = nextLabel ? `<p[^>]*>\\s*${nextLabel}\\s*</p>` : '</body>'
    const match = compact.match(new RegExp(`<p[^>]*>\\s*${labelPattern}\\s*</p>(.*?)(?:${endPattern}|$)`, 'i'))
    if (match?.[1]) sections[section.key] = textFromHtml(match[1])
  })

  if (Object.values(sections).some(Boolean)) return sections

  const plain = textFromHtml(html)
  SECTION_KEYS.forEach((section, index) => {
    const start = plain.indexOf(section.label)
    const nextStart = SECTION_KEYS[index + 1] ? plain.indexOf(SECTION_KEYS[index + 1].label) : -1
    if (start >= 0) {
      sections[section.key] = plain
        .slice(start + section.label.length, nextStart >= 0 ? nextStart : undefined)
        .trim()
    }
  })
  return sections
}

function escapeHtml(value = '') {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

export function buildReportHtml(sections, visit, sitter) {
  const accent = visit?.sitters?.accent_color || sitter?.accent_color || '#2D6A4F'
  const petName = visit?.clients?.pet_name || 'Pet'
  const businessName = visit?.sitters?.business_name || sitter?.business_name || 'PawNotes'
  const sitterName = visit?.sitters?.full_name || sitter?.full_name || 'Your Sitter'
  const visitDate = visit?.visit_date || ''

  const section = (title, content) => `
    <div style="padding:16px 20px;border-bottom:1px solid #E8E0D4;">
      <p style="margin:0 0 6px;font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:1.5px;color:${accent};">${title}</p>
      <p style="margin:0;font-size:14px;color:#4A3F35;line-height:1.6;">${escapeHtml(content || '')}</p>
    </div>`

  return `<!DOCTYPE html>
<html><head><meta charset="UTF-8"></head>
<body style="margin:0;padding:20px;background:#FAF7F2;font-family:sans-serif;">
  <div style="max-width:600px;margin:0 auto;">
    <div style="background:${accent};border-radius:16px 16px 0 0;padding:24px 20px;">
      <p style="margin:0 0 4px;font-size:22px;font-weight:700;color:#fff;">${escapeHtml(petName)}'s Visit Report</p>
      <p style="margin:0;font-size:12px;color:rgba(255,255,255,0.65);">${escapeHtml(visitDate)}</p>
      <p style="margin:4px 0 0;font-size:11px;color:rgba(255,255,255,0.45);text-transform:uppercase;">${escapeHtml(businessName)} · PAWNOTES</p>
    </div>
    <div style="background:#fff;border-radius:0 0 16px 16px;border:1px solid #E8E0D4;">
      ${section('VISIT SUMMARY', sections.visit_summary)}
      ${section('HEALTH &amp; BEHAVIOR', sections.health_behavior)}
      ${section('WHAT WE DID', sections.what_we_did)}
      ${section('NOTES FOR OWNER', sections.notes_for_owner)}
    </div>
    <div style="text-align:center;padding:20px 0;">
      <p style="margin:0;font-size:11px;color:#B5A898;">Report by ${escapeHtml(sitterName)} · ${escapeHtml(businessName)}<br>Powered by PawNotes</p>
    </div>
  </div>
</body></html>`
}

export function reportTitle(visit) {
  return `${visit?.clients?.pet_name || 'Pet'}'s Visit Report`
}

export function reportFileName(visit) {
  return `${reportTitle(visit).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'visit-report'}.pdf`
}

export const reportSections = SECTION_KEYS
