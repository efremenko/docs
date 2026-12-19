# Модель данных (CDM / LDM)

> Проектная модель данных сервиса «СОВ»: границы ограниченного контекста,
> концептуальная модель домена (CDM), логическая ER-модель (LDM) и спецификация
> атрибутов целевых транзакционных сущностей. Документ описывает целевую схему
> хранения данных сервиса, передаваемую команде разработки. Архитектурный
> контекст — в [Архитектурном обзоре (C4 Model)](/arch-c4), правила организации
> вывоза — в [Каталоге бизнес-правил](/sa-business-rules), сквозные потоки — на
> странице [Sequence Diagram](/arch-sequence).

::: info Границы доменной модели и допущения демо-стенда
В целевом промышленном ландшафте ритейла справочники и учётные регистры
принадлежат внешним мастер-системам, и сервис «СОВ» не дублирует их в своей БД:

| Мастер-система | Данные, которыми владеет система |
|---|---|
| **PIM** | Справочник SKU, наименования, единицы измерения и ставки НДС |
| **ERP** | Партии поставок, закупочные цены и складские остатки |
| **POS / DWH** | История продаж для расчёта неликвидности |
| **SCM** | Связки «поставщик → магазин» и маршрутизация точек вывоза |
| **SRM** | Реквизиты юридических лиц и контактные лица поставщиков |
| **HR / IDM** | Профили, подразделения и роли сотрудников ритейла |

Взаимодействие с внешним ИИ-контролёром (n8n + LLM Gateway), почтовым шлюзом и
контуром ЭДО остаётся контрактным и также не порождает в БД «СОВ» таблиц этих
систем. Итого целевой ландшафт включает девять внешних систем: шесть
мастер-систем (PIM, ERP, POS / DWH, SCM, SRM, HR / IDM) и три внешних контура
(ИИ-контролёр, почтовый шлюз, ЭДО).

В интерактивном демо-стенде перечисленные справочники и регистры материализованы
в единой локальной БД, чтобы прототип работал автономно и без интеграций. Это
допущение стенда, а не целевая граница ответственности сервиса. Целевая модель
«СОВ» ниже изолирует только собственный ограниченный контекст (**Bounded
Context**) — задания на перемещение в буфер, заявки поставщику, соглашения о
возврате и журнал прогонов, — а на мастер-объекты ссылается по внешним
идентификаторам (External Reference IDs).
:::

## 1. Концептуальная модель (CDM)

### 1.1. Доменные сущности ядра «СОВ»

| Домен | Доменные сущности | Назначение |
|---|---|---|
| Задание в буфер | Задание на перемещение в буфер, Позиция задания | План отбора неликвидных позиций в буферную зону, канал доставки (Magic Link или документ по почте), фактические данные склада и результат ИИ-аудита |
| Заявка на возврат | Заявка на возврат поставщику, Позиция заявки на возврат | Согласование возврата с поставщиком: запрошенное, верифицированное ИИ и одобренное количество, причина расхождения, признак ручной проверки |
| Соглашение о возврате | Соглашение о возврате (СОВ), Прогон формирования соглашений | Консолидированное соглашение по паре «поставщик × точка отгрузки», суммы и НДС, печатная форма, статус отправки в ЭДО и журнал плановых и догоняющих прогонов |

### 1.2. Внешние контекстные ссылки (External References)

Мастер-объекты не являются таблицами БД «СОВ». В собственном контексте хранятся
только их внешние идентификаторы (часть — в виде снимка на момент документа):

| Внешний мастер-объект | Мастер-система-владелец | Как представлен в контексте «СОВ» | Что не хранится в БД «СОВ» |
|---|---|---|---|
| **Товар (SKU)** | PIM | `sku_id` в позициях задания и заявки; наименование и единица измерения подтягиваются по контракту, ставка НДС фиксируется снимком в соглашении | Карточка товара, категории, артикулы и штрихкоды поставщика |
| **Поставщик** | SRM | `supplier_id` в позиции задания, заявке и соглашении | Реквизиты юрлица, ИНН, договорные условия возврата |
| **Контакт поставщика** | SRM | `supplier_contact_id` в заявке на возврат | ФИО, телефон, e-mail согласующего лица |
| **Локация / Магазин / Точка отгрузки** | SCM / ERP | `source_store_id` (магазин-источник) и `pickup_location_id` (точка вывоза) в задании и заявке; `pickup_location_id` в соглашении | Справочник объектов сети, адреса, зоны хранения |
| **Сотрудник ритейла** | HR / IDM | `created_by_employee_id` в задании и `assigned_mtz_id` в заявке | Профили, должности, роли и права доступа |

::: tip Демо-стенд
В демонстрационной версии перечисленные объекты лежат в единой локальной БД
рядом с транзакционными таблицами «СОВ» — для автономного запуска прототипа.
В целевой промышленной архитектуре эти таблицы не входят в контур ответственной
БД сервиса и заменяются внешними ссылками.
:::

### 1.3. Концептуальная схема (CDM)

```mermaid
flowchart LR
    subgraph EXT["Внешние мастер-системы — вне БД «СОВ»"]
        direction TB
        PIM["PIM<br/>товар (SKU), ставка НДС"]
        SRM["SRM<br/>поставщик, контакт поставщика"]
        SCM["SCM / ERP<br/>магазин, точка отгрузки"]
        HR["HR / IDM<br/>сотрудник ритейла"]
    end

    subgraph SOV["Bounded Context «СОВ» — собственная БД сервиса"]
        direction TB
        BT["Задание на перемещение в буфер"]
        BTI["Позиция задания"]
        SRR["Заявка на возврат поставщику"]
        SRRI["Позиция заявки на возврат"]
        RA["Соглашение о возврате (СОВ)"]
        RUN["Прогон формирования соглашений"]
        BT -->|"1 : N"| BTI
        BT -->|"1 : N"| SRR
        SRR -->|"1 : N"| SRRI
        RUN -->|"1 : N"| RA
        RA -->|"1 : N"| SRRI
    end

    PIM -.->|"sku_id"| BTI
    PIM -.->|"sku_id"| SRRI
    SRM -.->|"supplier_id"| BTI
    SRM -.->|"supplier_id"| SRR
    SRM -.->|"supplier_contact_id"| SRR
    SRM -.->|"supplier_id"| RA
    SCM -.->|"source_store_id"| BT
    SCM -.->|"source_store_id, pickup_location_id"| SRR
    SCM -.->|"pickup_location_id"| RA
    HR -.->|"created_by_employee_id"| BT
    HR -.->|"assigned_mtz_id"| SRR
```

### 1.4. Бизнес-связи и кардинальности

| Связь | Кардинальность | Доменное правило |
|---|---|---|
| Задание на перемещение в буфер → Позиция задания | 1 : N | Задание состоит из позиций «SKU поставщика», отбираемых в буферную зону |
| Задание на перемещение в буфер → Заявка на возврат поставщику | 1 : N | Задание служит планом к отбору, по которому формируются заявки поставщикам |
| Заявка на возврат поставщику → Позиция заявки на возврат | 1 : N | Заявка содержит позиции с запрошенным, фактическим, верифицированным и одобренным количеством |
| Прогон формирования соглашений → Соглашение о возврате | 1 : N | Один плановый или догоняющий прогон планировщика может выпустить несколько соглашений — по одному на группу «поставщик × точка отгрузки» |
| Соглашение о возврате → Позиция заявки на возврат | 1 : N (0..1) | Позиция заявки включается не более чем в одно соглашение о возврате |

### 1.5. Жизненный цикл позиции возврата

1. **Формирование задания.** Сотрудник МТЗ (HR / IDM) отбирает неликвидные
   позиции по данным о продажах (POS / DWH) и остаткам (ERP) и формирует задание
   на перемещение в буферную зону. Позиции задания ссылаются на товар (PIM) и
   поставщика (SRM).
2. **Доставка задания складу.** Задание выдаётся по одноразовой Magic Link-ссылке
   (`magic_link`) либо печатной формой документа по электронной почте
   (`email_document`). Криптографический токен действует ограниченное время,
   TTL — 72 часа.
3. **Фактический подсчёт склада.** Исполнитель склада вносит фактическое
   количество приёмки в буфер (Б-02) и комментарий при расхождении или
   повреждении упаковки.
4. **ИИ-аудит расхождений.** Внешний ИИ-контролёр анализирует план, факт и
   комментарий склада и возвращает рекомендованное количество (`verified_qty`),
   причину расхождения (`reason_code`) и признак ручной проверки
   (`requires_manual_review`). Доменное ядро валидирует результат и фиксирует
   подтверждённые значения.
5. **Заявка поставщику.** Сотрудник МТЗ формирует заявку на возврат. Поставщик
   согласовывает или отклоняет позиции и может скорректировать количество.
   Позиции с одобрением не ниже порога (70 % запрошенного объёма) допускаются к
   включению в СОВ напрямую; при меньшей доле решение принимает сотрудник
   (подтвердить включение или вернуть товар в продажу).
6. **Выпуск СОВ.** Фоновый планировщик отбирает согласованные позиции, ещё не
   включённые в соглашения, консолидирует их по паре «поставщик × точка
   отгрузки», рассчитывает суммы и НДС, фиксирует соглашение и передаёт печатную
   форму в ЭДО. Позиции, включённые в соглашение, получают ссылку `agreement_id`
   и не могут быть включены повторно.

## 2. Логическая модель (LDM)

### 2.1. Состав логической модели

| Домен LDM | Логические сущности | Назначение |
|---|---|---|
| Задание в буфер | `buffer_tasks`, `buffer_task_items` | Задание, канал доставки и Magic Link, снимок плана, факт склада и результат ИИ-аудита |
| Заявки поставщику | `supplier_return_requests`, `supplier_return_request_items` | Согласование возврата: запрошенное, фактическое, верифицированное и одобренное количество, причина расхождения, признак ручной проверки |
| Соглашения и прогоны | `return_agreements`, `agreement_runs` | Консолидированные СОВ, финансовые итоги, печатная форма, статус ЭДО и журнал прогонов планировщика |

### 2.2. ER-диаграмма

```mermaid
erDiagram
    BUFFER_TASKS ||--o{ BUFFER_TASK_ITEMS : "содержит позиции"
    BUFFER_TASKS ||--o{ SUPPLIER_RETURN_REQUESTS : "план к отбору"
    SUPPLIER_RETURN_REQUESTS ||--o{ SUPPLIER_RETURN_REQUEST_ITEMS : "содержит позиции"
    AGREEMENT_RUNS ||--o{ RETURN_AGREEMENTS : "выпускает соглашения"
    RETURN_AGREEMENTS ||--o{ SUPPLIER_RETURN_REQUEST_ITEMS : "включает позиции"

    BUFFER_TASKS {
        bigint id PK
        text number UK "NOT NULL"
        bigint source_store_id FK "внешний ключ: SCM / ERP, INDEX"
        text delivery_channel "magic_link | email_document, NOT NULL"
        text magic_token UK "NULL для email_document"
        timestamptz expires_at "TTL 72h, NOT NULL, INDEX"
        text task_status "pending | completed | expired, NOT NULL, INDEX"
        bigint created_by_employee_id FK "внешний ключ: HR / IDM, NOT NULL, INDEX"
        timestamptz created_at "NOT NULL"
        timestamptz submitted_at
        timestamptz completed_at
        timestamptz audit_at "маркер идемпотентности callback"
    }
    BUFFER_TASK_ITEMS {
        bigint id PK
        bigint buffer_task_id FK "INDEX, NOT NULL"
        integer line_no "UNIQUE buffer_task_id + line_no, NOT NULL"
        bigint sku_id FK "внешний ключ: PIM, NOT NULL, INDEX"
        bigint supplier_id FK "внешний ключ: SRM, NOT NULL, INDEX"
        text location_code "снимок кода буферной зоны"
        integer planned_qty "NOT NULL"
        integer warehouse_actual_qty "факт приёмки в буфер"
        integer verified_qty "подтверждено ИИ-агентом"
        varchar reason_code "причина расхождения"
        boolean requires_manual_review "NOT NULL"
        text warehouse_comment
        text ai_note
    }
    SUPPLIER_RETURN_REQUESTS {
        bigint id PK
        text number UK "NOT NULL"
        bigint supplier_id FK "внешний ключ: SRM, NOT NULL, INDEX"
        bigint source_store_id FK "внешний ключ: SCM / ERP, NOT NULL, INDEX"
        bigint pickup_location_id FK "внешний ключ: SCM / ERP, NOT NULL, INDEX"
        text pickup_method "store | rc | sc, NOT NULL"
        bigint assigned_mtz_id FK "внешний ключ: HR / IDM, NOT NULL, INDEX"
        bigint supplier_contact_id FK "внешний ключ: SRM"
        bigint buffer_task_id FK "INDEX"
        text status "NOT NULL, INDEX"
        timestamptz auto_approve_at
        timestamptz created_at "NOT NULL"
        timestamptz decided_at
        text decided_by_name
    }
    SUPPLIER_RETURN_REQUEST_ITEMS {
        bigint id PK
        bigint request_id FK "INDEX, NOT NULL"
        integer line_no "UNIQUE request_id + line_no, NOT NULL"
        bigint sku_id FK "внешний ключ: PIM, NOT NULL, INDEX"
        integer requested_qty "NOT NULL"
        integer warehouse_actual_qty "факт склада"
        integer verified_qty "верифицировано ИИ-агентом"
        varchar reason_code "причина расхождения"
        boolean requires_manual_review "NOT NULL"
        integer approved_qty "согласовано поставщиком"
        text decision "approved | rejected"
        text supplier_comment
        text employee_decision "confirm_sov | return_to_sale"
        bigint agreement_id FK "INDEX, NULL до включения в СОВ"
    }
    RETURN_AGREEMENTS {
        bigint id PK
        text number UK "NOT NULL"
        date agreement_date "NOT NULL, INDEX"
        bigint supplier_id FK "внешний ключ: SRM, NOT NULL, INDEX"
        bigint pickup_location_id FK "внешний ключ: SCM / ERP, NOT NULL, INDEX"
        text pickup_method "store | rc | sc, NOT NULL"
        integer total_sku "NOT NULL"
        integer total_qty "NOT NULL"
        numeric total_net "NOT NULL"
        numeric vat_rate "NOT NULL"
        numeric total_vat "NOT NULL"
        numeric total_gross "NOT NULL"
        text amount_in_words "NOT NULL"
        text edo_status "статус отправки в ЭДО, NOT NULL, INDEX"
        text pdf_file_path "ссылка на PDF в хранилище"
        bigint run_id FK "INDEX, NOT NULL"
        timestamptz created_at "NOT NULL"
    }
    AGREEMENT_RUNS {
        bigint id PK
        text run_type "scheduled | catch_up, NOT NULL"
        timestamptz started_at "NOT NULL, INDEX"
        timestamptz finished_at
        text status "running | success | failed, NOT NULL, INDEX"
        integer groups_count "NOT NULL"
        integer created_count "NOT NULL"
        integer failed_count "NOT NULL"
        jsonb summary "NOT NULL"
    }
```

### 2.3. Разделение ролей локаций: магазин-источник и точка отгрузки

Магазин-источник и точка отгрузки — разные роли внешних объектов сети, поэтому в
транзакционных таблицах «СОВ» используются отдельные внешние ключи-ссылки.

| Атрибут | Где используется | Доменный смысл |
|---|---|---|
| `source_store_id` | `buffer_tasks`, `supplier_return_requests` | Магазин-источник: где физически находится товар и буферная зона и кто инициирует задание или заявку. Внешняя ссылка на SCM / ERP |
| `pickup_location_id` | `supplier_return_requests`, `return_agreements` | Точка отгрузки: магазин, РЦ или СЦ, куда поставщик приезжает за товаром; ключ консолидации СОВ вместе с поставщиком. Внешняя ссылка на SCM / ERP |
| `pickup_method` | `supplier_return_requests`, `return_agreements` | Тип точки отгрузки: `store` (магазин), `rc` (распределительный центр), `sc` (сортировочный центр) |
| `location_code` | `buffer_task_items` | Снимок кода места хранения (буферной зоны) на момент формирования задания для печатных форм и истории |

::: tip Почему это важно
Консолидация вывоза в СОВ выполняется по паре **«поставщик × точка отгрузки»**, а
не по магазину-источнику. Один и тот же магазин может отгружать возвраты в разные
точки в зависимости от договора поставщика, поэтому роли нельзя смешивать в одном
атрибуте.
:::

### 2.4. Ключевые атрибуты: факт склада, ИИ-верификация и решение поставщика

| Атрибут | Где используется | Доменный смысл |
|---|---|---|
| `planned_qty` | `buffer_task_items` | Плановое количество к отбору в буфер, больше нуля |
| `requested_qty` | `supplier_return_request_items` | Запрошенное к возврату количество, больше нуля |
| `warehouse_actual_qty` | `buffer_task_items`, `supplier_return_request_items` | Фактическое количество приёмки в буфер по данным склада (факт Б-02); база для сверки с планом и контроля полноты ввода |
| `verified_qty` | `buffer_task_items`, `supplier_return_request_items` | Количество, подтверждённое ИИ-агентом после сверки плана, факта и комментария склада; не превышает факт приёмки в буфер |
| `reason_code` | `buffer_task_items`, `supplier_return_request_items` | Причина расхождения, классифицированная ИИ-агентом: `none`, `shortage`, `damaged_packaging`, `defect`, `typo_suspected`, `other` |
| `requires_manual_review` | `buffer_task_items`, `supplier_return_request_items` | Признак необходимости ручного решения сотрудника МТЗ по позиции |
| `warehouse_comment` | `buffer_task_items` | Комментарий склада к приёмке, расхождению или повреждению упаковки |
| `approved_qty` | `supplier_return_request_items` | Количество, согласованное поставщиком: `0 ≤ approved_qty ≤ requested_qty` |
| `employee_decision` | `supplier_return_request_items` | Решение сотрудника МТЗ при одобрении ниже порога: `confirm_sov` или `return_to_sale` |
| `agreement_id` | `supplier_return_request_items` | Соглашение о возврате, в которое включена позиция; одна позиция — не более одного соглашения |

### 2.5. Маппинг внешних референсных ключей (External Reference IDs)

| Поле в таблицах «СОВ» | Таблицы «СОВ» | Мастер-система-источник | Смысл внешнего идентификатора |
|---|---|---|---|
| `sku_id` | `buffer_task_items`, `supplier_return_request_items` | **PIM** | Идентификатор товара (SKU); наименование и ставка НДС — из PIM |
| `supplier_id` | `buffer_task_items`, `supplier_return_requests`, `return_agreements` | **SRM** | Идентификатор поставщика (юридического лица) |
| `supplier_contact_id` | `supplier_return_requests` | **SRM** | Контактное лицо поставщика, согласующее заявку |
| `source_store_id` | `buffer_tasks`, `supplier_return_requests` | **SCM / ERP** | Магазин-источник, где находится товар и буферная зона |
| `pickup_location_id` | `supplier_return_requests`, `return_agreements` | **SCM / ERP** | Точка отгрузки (магазин, РЦ или СЦ) по маршрутизации SCM |
| `created_by_employee_id` | `buffer_tasks` | **HR / IDM** | Инициатор задания на перемещение в буфер |
| `assigned_mtz_id` | `supplier_return_requests` | **HR / IDM** | Ответственный сотрудник МТЗ по заявке |

::: warning Внешние ключи без локальной ссылочной целостности
Поля из таблицы выше хранят только внешние идентификаторы и не имеют локальных
FK-ограничений в БД «СОВ». Существование объекта и его актуальность гарантируются
контрактами мастер-систем и проверяются на входе; реквизиты и справочные признаки
не копируются в БД сервиса, кроме снимков, зафиксированных в документе (например,
ставка НДС и сумма прописью в соглашении). Данные POS / DWH и ERP об истории
продаж, партиях и складских остатках используются для выявления неликвидов и
расчёта плана, но не хранятся в собственном контексте «СОВ».
:::

## 3. Спецификация логических сущностей

### 3.1. Задание в буфер

#### `buffer_tasks`

| Поле | Тип | Ключ и ограничения | Nullable | Описание |
|---|---|---|---|---|
| `id` | `bigint` | <Badge type="pk" /> <Badge type="nn" /> | нет | Идентификатор задания на перемещение в буфер |
| `number` | `text` | <Badge type="uq" /> <Badge type="nn" /> | нет | Человекочитаемый номер задания |
| `source_store_id` | `bigint` | <Badge type="fk" /> → SCM / ERP (external) <Badge type="idx" /> <Badge type="nn" /> | нет | Магазин-источник, где находится буферная зона; внешняя контекстная ссылка |
| `delivery_channel` | `text` | <Badge type="nn" /> | нет | Канал доставки задания складу: `magic_link` (одноразовая ссылка) или `email_document` (печатная форма документа по e-mail) |
| `magic_token` | `text` | <Badge type="uq" /> | да | Одноразовый криптографический токен доступа по Magic Link; для канала `email_document` не используется |
| `expires_at` | `timestamptz` | <Badge type="idx" /> <Badge type="nn" /> | нет | Срок действия ссылки или документа: момент создания + 72 часа (TTL 72h) |
| `task_status` | `text` | <Badge type="idx" /> <Badge type="nn" /> | нет | Статус задания: `pending`, `completed`, `expired` |
| `created_by_employee_id` | `bigint` | <Badge type="fk" /> → HR / IDM (external) <Badge type="idx" /> <Badge type="nn" /> | нет | Инициатор задания — сотрудник МТЗ; внешняя контекстная ссылка |
| `created_at` | `timestamptz` | <Badge type="nn" /> | нет | Момент создания задания |
| `submitted_at` | `timestamptz` | — | да | Момент отправки фактических данных склада |
| `completed_at` | `timestamptz` | — | да | Момент завершения задания |
| `audit_at` | `timestamptz` | — | да | Момент успешного применения результата ИИ-аудита; маркер идемпотентности callback |
| `ai_summary` | `text` | — | да | Текстовое резюме ИИ-аудита для сотрудника МТЗ |

### 3.2. Позиции задания

#### `buffer_task_items`

| Поле | Тип | Ключ и ограничения | Nullable | Описание |
|---|---|---|---|---|
| `id` | `bigint` | <Badge type="pk" /> <Badge type="nn" /> | нет | Идентификатор позиции задания |
| `buffer_task_id` | `bigint` | <Badge type="fk" /> → `buffer_tasks.id` <Badge type="idx" /> <Badge type="nn" /> | нет | Задание на перемещение в буфер |
| `line_no` | `integer` | <Badge type="uq" /> (в паре с `buffer_task_id`) <Badge type="nn" /> | нет | Номер позиции в задании |
| `sku_id` | `bigint` | <Badge type="fk" /> → PIM (external) <Badge type="idx" /> <Badge type="nn" /> | нет | Товар (SKU) по справочнику PIM; внешняя контекстная ссылка |
| `supplier_id` | `bigint` | <Badge type="fk" /> → SRM (external) <Badge type="idx" /> <Badge type="nn" /> | нет | Поставщик позиции по справочнику SRM; внешняя контекстная ссылка |
| `location_code` | `text` | — | да | Снимок кода места хранения (буферной зоны) на момент формирования задания |
| `planned_qty` | `integer` | <Badge type="nn" /> | нет | Плановое количество к отбору в буфер, больше нуля |
| `warehouse_actual_qty` | `integer` | — | да | Фактическое количество приёмки в буфер (Б-02) по данным склада |
| `verified_qty` | `integer` | — | да | Количество, подтверждённое ИИ-агентом после аудита: `0 ≤ verified_qty ≤ warehouse_actual_qty` |
| `reason_code` | `varchar(32)` | — | да | Причина расхождения: `none`, `shortage`, `damaged_packaging`, `defect`, `typo_suspected`, `other` |
| `requires_manual_review` | `boolean` | <Badge type="nn" /> | нет | Признак необходимости ручной проверки позиции сотрудником МТЗ |
| `warehouse_comment` | `text` | — | да | Комментарий склада по позиции |
| `ai_note` | `text` | — | да | Пояснение ИИ-агента по позиции |

### 3.3. Заявки поставщику

#### `supplier_return_requests`

| Поле | Тип | Ключ и ограничения | Nullable | Описание |
|---|---|---|---|---|
| `id` | `bigint` | <Badge type="pk" /> <Badge type="nn" /> | нет | Идентификатор заявки на возврат поставщику |
| `number` | `text` | <Badge type="uq" /> <Badge type="nn" /> | нет | Человекочитаемый номер заявки |
| `supplier_id` | `bigint` | <Badge type="fk" /> → SRM (external) <Badge type="idx" /> <Badge type="nn" /> | нет | Поставщик; внешняя контекстная ссылка |
| `source_store_id` | `bigint` | <Badge type="fk" /> → SCM / ERP (external) <Badge type="idx" /> <Badge type="nn" /> | нет | Магазин-источник (инициатор заявки); внешняя контекстная ссылка |
| `pickup_location_id` | `bigint` | <Badge type="fk" /> → SCM / ERP (external) <Badge type="idx" /> <Badge type="nn" /> | нет | Точка отгрузки, куда поставщик приезжает за товаром; внешняя контекстная ссылка |
| `pickup_method` | `text` | <Badge type="nn" /> | нет | Тип точки отгрузки: `store`, `rc`, `sc` |
| `assigned_mtz_id` | `bigint` | <Badge type="fk" /> → HR / IDM (external) <Badge type="idx" /> <Badge type="nn" /> | нет | Ответственный сотрудник МТЗ; внешняя контекстная ссылка |
| `supplier_contact_id` | `bigint` | <Badge type="fk" /> → SRM (external) | да | Согласующий контакт поставщика; внешняя контекстная ссылка |
| `buffer_task_id` | `bigint` | <Badge type="fk" /> → `buffer_tasks.id` <Badge type="idx" /> | да | Задание в буфер, послужившее планом к отбору |
| `status` | `text` | <Badge type="idx" /> <Badge type="nn" /> | нет | Статус заявки: `pending`, `in_work_retailer`, `awaiting_sov`, `completed`, `cancelled` |
| `auto_approve_at` | `timestamptz` | — | да | Срок автосогласования заявки (создание + 3 дня) |
| `created_at` | `timestamptz` | <Badge type="nn" /> | нет | Момент создания заявки |
| `decided_at` | `timestamptz` | — | да | Момент финального решения по заявке |
| `decided_by_name` | `text` | — | да | Автор решения: сотрудник поставщика или автосогласование |

### 3.4. Позиции заявки

#### `supplier_return_request_items`

| Поле | Тип | Ключ и ограничения | Nullable | Описание |
|---|---|---|---|---|
| `id` | `bigint` | <Badge type="pk" /> <Badge type="nn" /> | нет | Идентификатор позиции заявки |
| `request_id` | `bigint` | <Badge type="fk" /> → `supplier_return_requests.id` <Badge type="idx" /> <Badge type="nn" /> | нет | Заявка на возврат поставщику |
| `line_no` | `integer` | <Badge type="uq" /> (в паре с `request_id`) <Badge type="nn" /> | нет | Номер позиции в заявке |
| `sku_id` | `bigint` | <Badge type="fk" /> → PIM (external) <Badge type="idx" /> <Badge type="nn" /> | нет | Товар (SKU) по справочнику PIM; внешняя контекстная ссылка |
| `requested_qty` | `integer` | <Badge type="nn" /> | нет | Запрошено к возврату, больше нуля |
| `warehouse_actual_qty` | `integer` | — | да | Фактическое количество приёмки в буфер по данным склада (факт Б-02) |
| `verified_qty` | `integer` | — | да | Количество, верифицированное ИИ-агентом: `0 ≤ verified_qty ≤ warehouse_actual_qty` |
| `reason_code` | `varchar(32)` | — | да | Причина расхождения, классифицированная ИИ-агентом: `none`, `shortage`, `damaged_packaging`, `defect`, `typo_suspected`, `other` |
| `requires_manual_review` | `boolean` | <Badge type="nn" /> | нет | Признак необходимости ручной проверки или подтверждения сотрудником МТЗ |
| `approved_qty` | `integer` | — | да | Количество, согласованное поставщиком: `0 ≤ approved_qty ≤ requested_qty` |
| `decision` | `text` | — | да | Решение поставщика: `approved` или `rejected` |
| `supplier_comment` | `text` | — | да | Комментарий поставщика при отказе или изменении количества |
| `employee_decision` | `text` | — | да | Решение сотрудника при одобрении ниже порога: `confirm_sov` или `return_to_sale` |
| `agreement_id` | `bigint` | <Badge type="fk" /> → `return_agreements.id` <Badge type="idx" /> | да | Соглашение о возврате, в которое включена позиция; заполняется один раз при выпуске СОВ |

### 3.5. Соглашения о возврате

#### `return_agreements`

| Поле | Тип | Ключ и ограничения | Nullable | Описание |
|---|---|---|---|---|
| `id` | `bigint` | <Badge type="pk" /> <Badge type="nn" /> | нет | Идентификатор соглашения о возврате (СОВ) |
| `number` | `text` | <Badge type="uq" /> <Badge type="nn" /> | нет | Номер соглашения в формате `СВ-XXXXXX` |
| `agreement_date` | `date` | <Badge type="idx" /> <Badge type="nn" /> | нет | Дата формирования соглашения (Europe/Moscow) |
| `supplier_id` | `bigint` | <Badge type="fk" /> → SRM (external) <Badge type="idx" /> <Badge type="nn" /> | нет | Поставщик; внешняя контекстная ссылка |
| `pickup_location_id` | `bigint` | <Badge type="fk" /> → SCM / ERP (external) <Badge type="idx" /> <Badge type="nn" /> | нет | Точка отгрузки; внешняя контекстная ссылка |
| `pickup_method` | `text` | <Badge type="nn" /> | нет | Тип точки отгрузки: `store`, `rc`, `sc` |
| `total_sku` | `integer` | <Badge type="nn" /> | нет | Количество уникальных SKU в соглашении |
| `total_qty` | `integer` | <Badge type="nn" /> | нет | Общее количество единиц к возврату |
| `total_net` | `numeric(14,2)` | <Badge type="nn" /> | нет | Сумма без НДС |
| `vat_rate` | `numeric(5,2)` | <Badge type="nn" /> | нет | Ставка НДС (из PIM), зафиксированная на дату формирования, % |
| `total_vat` | `numeric(14,2)` | <Badge type="nn" /> | нет | Сумма НДС |
| `total_gross` | `numeric(14,2)` | <Badge type="nn" /> | нет | Итоговая сумма с НДС: `total_net + total_vat` |
| `amount_in_words` | `text` | <Badge type="nn" /> | нет | Итоговая сумма прописью на русском языке |
| `edo_status` | `text` | <Badge type="idx" /> <Badge type="nn" /> | нет | Статус отправки в Оператор ЭДО: `pending`, `sent`, `delivered`, `signed`, `failed` |
| `pdf_file_path` | `text` | — | да | Ссылка на PDF-документ в защищённом хранилище печатных форм; `NULL` до успешной генерации |
| `run_id` | `bigint` | <Badge type="fk" /> → `agreement_runs.id` <Badge type="idx" /> <Badge type="nn" /> | нет | Прогон планировщика, в рамках которого выпущено соглашение |
| `created_at` | `timestamptz` | <Badge type="nn" /> | нет | Момент фиксации соглашения |

### 3.6. Журнал прогонов планировщика

#### `agreement_runs`

| Поле | Тип | Ключ и ограничения | Nullable | Описание |
|---|---|---|---|---|
| `id` | `bigint` | <Badge type="pk" /> <Badge type="nn" /> | нет | Идентификатор прогона формирования соглашений |
| `run_type` | `text` | <Badge type="nn" /> | нет | Тип прогона: `scheduled` (плановый по расписанию) или `catch_up` (догоняющий после пропущенного окна) |
| `started_at` | `timestamptz` | <Badge type="idx" /> <Badge type="nn" /> | нет | Момент начала прогона |
| `finished_at` | `timestamptz` | — | да | Момент завершения прогона |
| `status` | `text` | <Badge type="idx" /> <Badge type="nn" /> | нет | Статус прогона: `running`, `success`, `failed` |
| `groups_count` | `integer` | <Badge type="nn" /> | нет | Количество групп «поставщик × точка отгрузки» в прогоне |
| `created_count` | `integer` | <Badge type="nn" /> | нет | Количество сформированных документов (соглашений) |
| `failed_count` | `integer` | <Badge type="nn" /> | нет | Количество групп с ошибкой выпуска |
| `summary` | `jsonb` | <Badge type="nn" /> | нет | Структурированная сводка прогона: номера выпущенных соглашений и диагностика ошибок |

## 4. Инварианты и правила целостности

### 4.1. Структурные инварианты

1. **Задание и позиции.** Позиция принадлежит ровно одному заданию; пара
   `(buffer_task_id, line_no)` уникальна.
2. **Одноразовость доступа.** `magic_token` уникален и обязателен для канала
   `magic_link`; после истечения `expires_at` (TTL 72 часа) задание переводится в
   `expired`, а токен не принимается.
3. **Жизненный цикл задания.** Допустимые значения `buffer_tasks.task_status` —
   `pending`, `completed`, `expired`; после завершения или истечения срока
   возврат в `pending` запрещён.
4. **Заявка и позиции.** Позиция заявки принадлежит ровно одной заявке; пара
   `(request_id, line_no)` уникальна.
5. **Единственное включение в СОВ.** `agreement_id` — скалярный внешний ключ
   позиции заявки: одна позиция может быть включена не более чем в одно
   соглашение о возврате.
6. **Уникальность номеров.** Номера заданий, заявок и соглашений уникальны;
   внешние референсные ключи не имеют локальных FK-ограничений и проверяются на
   входе по контрактам мастер-систем.
7. **Один активный прогон.** В каждый момент времени допускается не более одного
   прогона в статусе `running`; ограничение обеспечивается блокировкой
   (частичный уникальный индекс по активному статусу). Параллельный плановый или
   догоняющий запуск ожидает завершения текущего.
8. **Соглашение и прогон.** Каждое соглашение ссылается на прогон
   (`run_id`); один прогон может выпустить несколько соглашений, по одному на
   группу «поставщик × точка отгрузки».

### 4.2. Количественные и финансовые инварианты

1. **Неотрицательность и положительный план.** `planned_qty > 0`,
   `requested_qty > 0`; `warehouse_actual_qty`, `verified_qty`, `approved_qty` не
   могут быть отрицательными.
2. **Подтверждение ИИ.** `0 ≤ verified_qty ≤ warehouse_actual_qty` на уровне
   позиции задания и позиции заявки; `verified_qty` не превышает фактическую
   приёмку в буфер.
3. **Комментарий при расхождении.** Если `warehouse_actual_qty ≠ planned_qty`
   либо зафиксировано повреждение упаковки или брак, комментарий склада
   (`warehouse_comment`) обязателен.
4. **Согласование заявки.** Для позиции заявки `requested_qty > 0`. При
   `decision = 'approved'` требуется `1 ≤ approved_qty ≤ requested_qty`; при
   `decision = 'rejected'` — `approved_qty = 0` и комментарий поставщика.
5. **Порог согласования и СОВ.** Позиция с одобрением не ниже 70 % запрошенного
   количества (`approved_qty × 10 ≥ requested_qty × 7`) включается в СОВ
   напрямую; при меньшей доле требуется решение сотрудника `confirm_sov` либо
   `return_to_sale`.
6. **Финансовая точность СОВ.** `total_net`, `vat_rate`, `total_vat`,
   `total_gross` неотрицательны; `total_gross = total_net + total_vat`;
   арифметика выполняется в десятичных числах с округлением до копеек
   (ROUND_HALF_UP). Суммы и ставка НДС фиксируются на дату формирования
   соглашения и не пересчитываются при повторном открытии документа.
7. **Согласованность итогов.** `total_sku`, `total_qty`, `total_net`,
   `total_vat`, `total_gross` соглашения равны агрегатам включённых в него
   позиций заявок.
8. **Идемпотентность выпуска.** Позиция, включённая в соглашение, не может быть
   повторно включена в другое соглашение; повторный запуск планировщика после
   частичного сбоя обрабатывает только оставшиеся позиции. Сбой генерации PDF
   или отправки в ЭДО не откатывает соглашение и не сбрасывает `agreement_id`:
   печатная форма перегенерируется по существующей СОВ, а статус доставки
   сохраняется для повторной отправки.

### 4.3. Статусная модель и производные состояния

- **Статус задания** (`buffer_tasks.task_status`): `pending` → `completed` либо
  `expired` при истечении срока действия ссылки или документа.
- **Статус заявки** (`supplier_return_requests.status`) — производное состояние по
  решениям поставщика и наличию соглашения: `pending`, `in_work_retailer`,
  `awaiting_sov`, `completed`, `cancelled`.
- **Статус отправки в ЭДО** (`return_agreements.edo_status`): `pending` → `sent` →
  `delivered` → `signed`; при ошибке шлюза — `failed` с последующей повторной
  отправкой. Смена статуса не влияет на юридическую фиксацию соглашения.
- **Статус прогона** (`agreement_runs.status`): `running` → `success` либо
  `failed`; частичные ошибки отражаются в счётчиках и сводке `summary`, а
  оставшиеся позиции подхватываются следующим догоняющим прогоном.
- **Ручное и автоматическое согласование.** Если поставщик не принял решение до
  `auto_approve_at` (создание заявки + 3 дня), заявка автоматически согласуется в
  полном объёме с автором решения «Автосогласование».

Связанные разделы: [Архитектурный обзор (C4 Model)](/arch-c4) ·
[Sequence Diagram (ключевые потоки)](/arch-sequence) ·
[Спецификация интеграционных контрактов](/sa-contracts) ·
[Каталог бизнес-правил](/sa-business-rules) ·
[Архитектура ИИ-агента и LLM Gateway](/arch-ai-agent) ·
[NFR и отказоустойчивость](/arch-nfr).
