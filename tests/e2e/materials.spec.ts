import { test, expect } from '@playwright/test'
// 0.9.7-A (D-72): the material kit per profile. The body data is read-only and set once at scene creation.
const expected = {
  High: { material: 'pbr', kit: 'PBRMaterial', ibl: '1' },
  Medium: { material: 'pbr', kit: 'PBRMaterial', ibl: '1' },
  Low: { material: 'standard', kit: 'StandardMaterial', ibl: '0' },
} as const
const scale = { High: 1, Medium: 0.85, Low: 0.7 }
const shadows = { High: 2048, Medium: 1024, Low: 0 }
const distance = { High: 220, Medium: 160, Low: 100 }
for (const renderer of ['webgl2', 'webgpu'] as const)
  for (const profile of ['High', 'Medium', 'Low'] as const)
    test(`${profile} mit ${renderer}: Materialsatz und Umgebungslicht`, async ({ page }) => {
      const errors: string[] = []
      page.on('console', (m) => {
        if (m.type() === 'error') errors.push(m.text())
      })
      page.on('pageerror', (e) => errors.push(e.message))
      await page.addInitScript(
        ([p, s, sh, d]) =>
          localStorage.setItem(
            'iron-frontier.settings',
            JSON.stringify({ profile: p, scale: s, shadows: sh, distance: d, modelStyle: 'concept' }),
          ),
        [profile, scale[profile], shadows[profile], distance[profile]] as const,
      )
      await page.goto('./?renderer=' + renderer)
      await expect(page.getByRole('button', { name: 'Neues Spiel' })).toBeVisible({ timeout: 50000 })
      const body = page.locator('body'),
        want = expected[profile]
      await expect(body).toHaveAttribute('data-material', want.material)
      await expect(body).toHaveAttribute('data-kit', want.kit)
      await expect(body).toHaveAttribute('data-ibl', want.ibl)
      expect(errors).toEqual([])
    })
