# Life RPG — пошаговый план разработки
**Подход:** сначала рабочий вертикальный сценарий на собственном iPhone, затем полное ядро MVP; не начинать с дизайна всей будущей RPG.
Основные документы: MASTER_SPEC.md, DESIGN_SYSTEM.md, versions/V1.0_MVP.md и последующие версии.
**Граница:** здесь план, а не готовый Xcode-проект. Оценки по времени не фиксируются без проверки доступного Mac/Xcode и сложности.

## 0. Подготовка (до кода)
- [ ] Создать Git-репозиторий LifeRPG и docs с этими документами.
- [ ] Выбрать Xcode, который поддерживает нужный iOS SDK и запуск на своём устройстве; проверить совместимость macOS. Deployment Target iOS 17.0, iPhone only на старте. Не менять минимальную версию ради неподтверждённых API.
- [ ] Создать SwiftUI App с SwiftData и тестовым target (XCTest); bundle id, signing для собственного устройства.
- [ ] Добавить ru/uk/en String Catalog, базовые темы, каталоги ассетов, .gitignore (DerivedData, user data, секреты).
- [ ] Проверить build на iOS 17 Simulator и собственном iPhone; для App Store позже применять актуальное требование SDK.
**Gate:** чистый проект собирается и запускается; никакого сервера.

## 1. Структура проекта
Предлагаемая структура, не создавать пустые модули всех будущих версий:
```text
LifeRPG/
  App/                     # LifeRPGApp, RootRouter, DI, ModelContainer
  Core/
    Domain/                # Entities/DTOs, rules, protocols
    RPGEngine/             # LevelCurve, RewardCalculator, RewardService
    Persistence/          # SwiftData schemas, repositories, migrations
    DesignSystem/         # tokens, reusable views
    Localization/
    Utilities/             # clock, calendar, unit conversion
  Features/
    Onboarding/
    Home/
    Quests/
    Character/
    MyPath/
    Training/
    Rewards/
    Settings/
  Resources/               # Assets, Localizable.xcstrings
LifeRPGTests/
LifeRPGUITests/
docs/
```
View поглощает только ViewState и команды, ViewModel оркестрирует UseCases. Domain не импортирует SwiftUI/SwiftData по необходимости; адаптация в repository. Не создавать абстракции без полезного тестового или интеграционного сценария. Dependency injection через initializer/Environment; testable clock/calendar и in-memory store. Предпочитать стандартные Apple API, минимум зависимостей.

## 2. Локальная база / профиль
- [ ] Определить VersionedSchema v1, модели LocalProfile/Settings, VisionRevision, Skill, Goal/Milestone, QuestTemplate/Occurrence, RewardEvent/SkillAllocation, AchievementUnlock, RewardDefinition/Redemption, Exercise/Program/Session/Set.
- [ ] UUID, даты/таймзоны, явные связи, soft delete где нужно; уникальные ключи occurrence/reward; импорт/экспорт DTO не завязан на внутренние SwiftData ID.
- [ ] ModelContainer для приложения, тестовый in-memory контейнер, репозитории. Обработать невозможность открыть store без молчаливого удаления.
- [ ] Локальные фотографии и миниатюры, PhotosPicker, управление нессылочными файлами.
- [ ] XCTest для CRUD, перезапуска, удаления и ограничений.
**Gate:** создать локального героя и сохранить данные, затем открыть офлайн после перезапуска.

## 3. RPG Engine (до большого UI)
- [ ] Pure LevelCurve + 99 порогов, кумулятивная сумма, текущий остаток, 100 gate; rank локализация.
- [ ] RewardPolicy v1: EXP по сложности, лимиты, Gold, skill allocation, onboarding и workout, правила из MASTER_SPEC.
- [ ] RewardService + ledger; сериализовать записи, предотвращать повтор sourceKey, сохранять атомарно с доменным действием.
- [ ] Undo/compensation, повторное завершение, negative Gold recovery policy; derived balance/level, проверка кешей.
- [ ] Achievement rules: первые квесты/тренировки/стабильность; уникальные unlocks.
- [ ] Unit tests: L1, L99, L100, crossing levels, rounding (819780 sum), 0 balance, cap, skill split, repeat/undo, time zone/day, duplicate source. Симуляции 100–250 EXP за календарный день.
**Gate:** тесты проходят без UI; два вызова одной команды дают одну награду; уровень и Gold вычисляются из ledger.

## 4. Вертикальный прототип (самый ранний полезный билд)
- [ ] Design tokens, базовые Button/Card/ProgressBar/QuestRow и preview в трёх языках.
- [ ] RootRouter: onboarding → 5-tab TabView, NavigationStack per tab, заглушки только в dev build.
- [ ] Онбординг героя + Vision черновик/пропуск + первый квест; простые аватар/фото, onboarding award.
- [ ] Home (XP/Gold/level/quest) и простая форма одноразового квеста, completion/undo, XP toast.
- [ ] Проверить полный цикл offline + restart, отладить одну награду end-to-end.
**Gate:** автор может уже пользоваться базовой петлёй каждый день. Не ждать полной графики.

## 5. Квесты, путь и персонаж
- [ ] CRUD QuestTemplate + occurrence генерация по локальному дню на спрос, не зависеть от background task. Разово, ежедневно, дни недели; дедлайн, история, перенос/архив, изменение будущих повторов.
- [ ] Goal/Milestone, Vision revisions, Story rewards, связи квестов и целей.
- [ ] Character skill list, profile editor, ранги, история EXP, уровни навыков, оценка Вершины.
- [ ] Проверить пользовательские сценарии на месяц, перенос времени/дня и повторное выполнение.
**Gate:** полноценная система целей и ежедневных квестов; простой UI без обучения всему сразу.

## 6. Training
- [ ] Seed небольшой оригинальный каталог упражнений + пользовательские упражнения, локализованные шаблоны.
- [ ] WorkoutProgram/Day, упражнения/плановые рабочие подходы и типы измерений.
- [ ] Активная сессия с автосохранением, валидируемый ввод веса/повторений/длительности, BW, длительность и дистанция, опциональная разминка/комментарий.
- [ ] Завершение сессии, snapshot плана/упражнения, история, сравнимые личные рекорды и базовый прогресс.
- [ ] RewardService интеграция, связанный квест, дедуп, корректировки. Не начислять за лишние подходы/веса и рекорды.
- [ ] Проверить завершение после закрытия app, ошибочные/невалидные числа, отмену, редактирование шаблона.
**Gate:** собственная реальная тренировка полностью записывается и даёт ровно одну награду.

## 7. Награды, настройки и восстановление
- [ ] Achievement list и автоматические unlocks, уведомления внутри приложения, простой Gold shop, redemption state/история, подтверждение.
- [ ] Language, units, rest, photo, версия, privacy. Системные уведомления только при готовности или перенос в V1.5.
- [ ] Versioned DTO archive с изображениями, валидируемая checksum/manifest, экспорт Files, тест roundtrip, импорт полной заменой с backup/confirm, rollback при ошибке/несовместимом формате; не считать экспорт шифрованным, предупредить пользователя.
- [ ] Удаление локальных данных с подтверждением и предупреждением про backup.
**Gate:** можно восстановить полный профиль на чистом тестовом store; повреждённый архив не меняет текущий.

## 8. Доведение MVP до релиза
- [ ] Удалить незаконченные кнопки/заглушки. UX-проверка с новым пользователем: onboarding, 3 квеста, цель, тренировка, награда, резервная копия.
- [ ] Accessibility: VoiceOver, Dynamic Type, Reduce Motion, зоны касания, контраст; три языка (включая plural/dates/decimal), малый iPhone и новые устройства, iOS 17 и актуальная iOS.
- [ ] Проверить производительность на длинной истории (например 10k–50k событий) и тренировках; fetch/агрегация порциями, без постоянной перерисовки/загрузки оригинальных фото.
- [ ] Провести unit/integration/UI regression; проверять data migrations с реальным тестовым backup.
- [ ] Личное использование: отслеживать, где слишком много действий, средний EXP/день, ощущение наград, ошибки тренировки и data loss. Параметры откалибровать через ruleVersion, не ломая историю.
- [ ] Выпустить личный стабильный билд; дальнейшая TestFlight/App Store публикация: проверить имя, актуальные правила Apple, signing, privacy policy/disclosure, скриншоты, icon, локализации, отсутствие неработающих функций. Не откладывать личный MVP из-за отсутствия cloud/соцмеханик.
**Gate:** checklist V1.0_MVP выполнен, никаких блокирующих потерь данных, дублированных EXP или crash критического пути.

## 9. Следующие версии
**V1.5:** миграции → главы/Boss Battles → календарь → дневник → графики/weekly achievements → training polish → уведомления и тесты.
**V2.0:** ModuleRegistry + Reward adapter → обучение → карьера → финансы → пользовательские модули по потребности. Выпускать по одному.
**V3.0:** privacy/provider decision → mock AIService → validated suggestions → explicit apply → ограниченная сеть/opt-in/fallback. Если безопасная реализация без аккаунта невозможна, сдвинуть сетевую часть позже.
**V4.0:** cloud design и security → auth optional → migration dry-run/preview → backup/restore → queue sync/conflicts → тесты изоляции и удаления → optional social. Не делать social раньше сохранности данных.
**V5.0:** оригинальные assets → модели предметов → коллекции и косметика → прозрачные сундуки → сезоны при спросе → sync/accessibility/производительность. Последний низкоприоритетный этап.

## 10. Правила работы с Codex / критерии задач
- Перед задачей прочитать MASTER_SPEC, текущий version spec и DESIGN_SYSTEM для UI. Не расширять scope без решения.
- Реализовывать маленькое end-to-end изменение: модели/миграция → domain tests → UI → integration checks, затем commit. Не менять формулу награды или минимальную iOS молча.
- Для каждого PR: что изменилось, тест-план, проверка offline, iOS 17, ru/uk/en, миграции, отсутствие side effects/дублирования. При ошибке сборки чинить в текущем этапе, не создавать обходную архитектуру без обсуждения.
- Не сохранять реальные тестовые личные данные, фото, токены или backups в Git.
- Любые изменения дизайна/продукта отражать в документации. Future features остаются вне кода до соответствующей версии.
- Definition of Done: сборка, проверки, пользовательский сценарий, фактическое сохранение, обработка ошибок, доступность, локализация, отсутствие регрессии и понятный коммит. Не утверждать, что тесты пройдены, если они не выполнялись.
