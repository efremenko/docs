import { defineConfig } from 'vitepress'

// Документация проекта LogPulse.
//
// Живёт в общем репозитории документации (docs.tefremenko.ru) отдельным
// проектом: свой корень сборки (этот каталог), свой `base` и свой вывод.
// Сайт публикуется на подпути /logpulse/, рядом с документацией СОВ (/sov/).
export default defineConfig({
  lang: 'ru-RU',
  title: 'LogPulse — проектная документация',
  description:
    'Проектная документация LogPulse: система уведомлений об инцидентах на объекте, ИИ-генерация текстов, ВК-рассылки и защита фактов.',
  // Сайт проекта LogPulse живёт на подпути /logpulse/.
  base: '/logpulse/',
  srcDir: 'docs',
  outDir: 'dist',
  cleanUrls: true,
  lastUpdated: false,
  // Строгий запрет индексации: мета-тег на каждой странице.
  head: [
    ['meta', { name: 'robots', content: 'noindex, nofollow, noarchive' }],
    ['meta', { name: 'googlebot', content: 'noindex, nofollow, noarchive' }],
    ['meta', { name: 'yandex', content: 'noindex, nofollow, noarchive' }],
    ['meta', { name: 'referrer', content: 'no-referrer' }]
  ],

  themeConfig: {
    siteTitle: 'LogPulse · документация',

    outline: {
      level: [2, 3],
      label: 'На этой странице'
    },

    nav: [
      { text: 'Главная', link: '/' },
      { text: 'Техническое задание', link: '/tz' },
      { text: 'Архитектура', link: '/architecture' },
      { text: 'Дизайн', link: '/design' }
    ],

    sidebar: [
      {
        text: 'Проект',
        collapsed: false,
        items: [
          { text: 'Обзор', link: '/' },
          { text: 'Техническое задание', link: '/tz' }
        ]
      },
      {
        text: 'Проектирование',
        collapsed: false,
        items: [
          { text: 'Архитектура (MVP)', link: '/architecture' },
          { text: 'Дизайн-система и UI-спецификация', link: '/design' }
        ]
      },
      {
        text: 'Качество',
        collapsed: false,
        items: [
          { text: 'Матрица приёмки (AC-M01–AC-M14)', link: '/acceptance' },
          { text: 'Демо-сценарии и состояния', link: '/demo-scenarios' },
          { text: 'Производительность (замеры)', link: '/performance' }
        ]
      },
      {
        text: 'Приложения',
        collapsed: false,
        items: [
          { text: 'Принятые решения (DECISIONS)', link: '/decisions' },
          { text: 'Промпт для ИИ-агента', link: '/ai-agent-prompt' }
        ]
      }
    ],

    search: {
      provider: 'local',
      options: {
        translations: {
          button: { buttonText: 'Поиск', buttonAriaLabel: 'Поиск по документации' },
          modal: {
            noResultsText: 'Ничего не найдено',
            resetButtonTitle: 'Сбросить',
            footer: {
              selectText: 'выбрать',
              navigateText: 'перейти',
              closeText: 'закрыть'
            }
          }
        }
      }
    },

    darkModeSwitchLabel: 'Тема',
    lightModeSwitchTitle: 'Включить светлую тему',
    darkModeSwitchTitle: 'Включить тёмную тему',
    sidebarMenuLabel: 'Меню',
    returnToTopLabel: 'Наверх',
    docFooter: {
      prev: 'Предыдущий раздел',
      next: 'Следующий раздел'
    },

    footer: {
      message: 'Проектная документация LogPulse · MVP',
      copyright: '© 2026 · LogPulse'
    }
  }
})
