import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import {
  AlarmClock,
  Archive,
  ArrowUpRight,
  Check,
  ChevronDown,
  Circle,
  Clock3,
  Code2,
  Coffee,
  Download,
  GraduationCap,
  LayoutGrid,
  ListTodo,
  Plus,
  Repeat2,
  Sparkles,
  Trash2,
  BriefcaseBusiness,
  Settings as SettingsIcon,
  Upload,
  X,
} from "lucide-react";
import type { User } from "firebase/auth";
import SettingsPage from "./SettingsPage";
import { useSettings } from "./settingsContext";
import {
  createInitialData,
  createCategory,
  createId,
  getCategoryProgress,
  getSubtaskProgress,
  isOverdue,
  loadData,
  parseStoredData,
  removeCategory,
  removeTask,
  saveData,
  toggleSubtaskCompletion,
  toggleTaskCompletion,
  upsertTask,
  type Category,
  type Recurrence,
  type StoredData,
  type Task,
} from "./taskData";

type AppProps = {
  user: User | null;
  storageKey: string;
  onAccountClick: () => void;
  onSignOut?: () => void;
  onResendVerification?: () => Promise<void>;
};

function CategoryIcon({ name, size = 17 }: { name: string; size?: number }) {
  if (name === "Study") return <GraduationCap size={size} />;
  if (name === "Work") return <BriefcaseBusiness size={size} />;
  if (name === "Programming") return <Code2 size={size} />;
  if (name === "Personal") return <Coffee size={size} />;
  return <Circle size={size} />;
}

function formatDeadline(value: string) {
  const date = new Date(value);
  return new Intl.DateTimeFormat(document.documentElement.lang, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

function App({ user, storageKey, onAccountClick, onSignOut, onResendVerification }: AppProps) {
  const { t } = useTranslation();
  const { profile } = useSettings();
  const [initialLoad] = useState(() => {
    try {
      return { data: loadData(localStorage, storageKey), error: "" };
    } catch (error) {
      return {
        data: createInitialData(),
        error:
          error instanceof Error
            ? error.message
            : "Saved data could not be read. It has not been changed.",
      };
    }
  });
  const [data, setData] = useState<StoredData>(initialLoad.data);
  const [storageError, setStorageError] = useState(initialLoad.error);
  const [selectedId, setSelectedId] = useState(
    initialLoad.data.preferences?.selectedCategoryId ?? initialLoad.data.categories[0]?.id ?? "",
  );
  const [showCompleted, setShowCompleted] = useState(
    initialLoad.data.preferences?.showCompleted ?? true,
  );
  const [categoryInput, setCategoryInput] = useState("");
  const [categoryFormOpen, setCategoryFormOpen] = useState(false);
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [clock, setClock] = useState(() => Date.now());
  const [profileOpen, setProfileOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [profileMessage, setProfileMessage] = useState("");
  const [importError, setImportError] = useState("");
  const selectedCategory =
    data.categories.find((category) => category.id === selectedId) ?? data.categories[0];
  const activeCategoryId = selectedCategory?.id ?? "";
  const categoryTasks = useMemo(
    () => data.tasks.filter((task) => task.categoryId === activeCategoryId),
    [data.tasks, activeCategoryId],
  );
  const activeTasks = categoryTasks.filter((task) => !task.completed);
  const completedTasks = categoryTasks.filter((task) => task.completed);
  const completion = getCategoryProgress(categoryTasks);

  useEffect(() => {
    if (storageError) return;
    try {
      saveData(
        {
          ...data,
          preferences: { selectedCategoryId: selectedId, showCompleted },
        },
        localStorage,
        storageKey,
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not save your local data.";
      window.setTimeout(() => setStorageError(message), 0);
    }
  }, [data, selectedId, showCompleted, storageError, storageKey]);

  useEffect(() => {
    const timer = window.setInterval(() => setClock(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  function addCategory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = categoryInput.trim();
    if (!name) return;
    if (data.categories.some((category) => category.name.toLowerCase() === name.toLowerCase())) {
      window.alert("A category with that name already exists.");
      return;
    }
    const category = createCategory(name, data.categories);
    setData((current) => ({ ...current, categories: [...current.categories, category] }));
    setSelectedId(category.id);
    setCategoryInput("");
    setCategoryFormOpen(false);
  }

  function deleteCategory(category: Category) {
    if (!window.confirm(`Delete “${category.name}” and all of its tasks?`)) return;
    setData((current) => removeCategory(current, category.id));
  }

  function saveTask(task: Task) {
    setData((current) => upsertTask(current, task, Boolean(editingTask)));
    setTaskModalOpen(false);
    setEditingTask(null);
  }

  function toggleTask(taskId: string) {
    setData((current) => toggleTaskCompletion(current, taskId));
  }

  function toggleSubtask(taskId: string, subtaskId: string) {
    setData((current) => toggleSubtaskCompletion(current, taskId, subtaskId));
  }

  function deleteTask(taskId: string) {
    setData((current) => removeTask(current, taskId));
  }

  function clearCompleted() {
    if (!completedTasks.length) return;
    if (
      !window.confirm(
        `Clear all ${completedTasks.length} completed tasks in ${selectedCategory?.name}?`,
      )
    ) {
      return;
    }
    setData((current) => ({
      ...current,
      tasks: current.tasks.filter((task) => task.categoryId !== selectedId || !task.completed),
    }));
  }

  function openNewTask() {
    setEditingTask(null);
    setTaskModalOpen(true);
  }

  function openEditTask(task: Task) {
    setEditingTask(task);
    setTaskModalOpen(true);
  }

  function downloadFile(contents: string, filename: string, type = "application/json") {
    const url = URL.createObjectURL(new Blob([contents], { type }));
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
  }

  function exportBackup() {
    const backup = {
      ...data,
      preferences: { selectedCategoryId: selectedId, showCompleted },
    };
    downloadFile(
      `${JSON.stringify(backup, null, 2)}\n`,
      `daymark-backup-${new Date().toISOString().slice(0, 10)}.json`,
    );
  }

  function exportSavedData() {
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved === null) throw new Error("No saved data was found for this workspace.");
      downloadFile(saved, `daymark-recovery-${new Date().toISOString().slice(0, 10)}.json`);
    } catch (error) {
      setImportError(error instanceof Error ? error.message : "Could not export saved data.");
    }
  }

  async function importBackup(file: File | undefined) {
    setImportError("");
    if (!file) return;
    try {
      const imported = parseStoredData(await file.text());
      if (
        !window.confirm(
          "Replace this workspace with the imported data? A backup will be saved first.",
        )
      ) {
        return;
      }
      const current = localStorage.getItem(storageKey);
      if (current !== null) {
        const baseBackupKey = `${storageKey}.backup.${Date.now()}`;
        let backupKey = baseBackupKey;
        let backupNumber = 1;
        while (localStorage.getItem(backupKey) !== null) {
          backupKey = `${baseBackupKey}.${backupNumber++}`;
        }
        localStorage.setItem(backupKey, current);
      }
      setData(imported);
      setSelectedId(imported.preferences?.selectedCategoryId ?? imported.categories[0]?.id ?? "");
      setShowCompleted(imported.preferences?.showCompleted ?? true);
      setStorageError("");
    } catch (error) {
      setImportError(error instanceof Error ? error.message : "The backup could not be imported.");
    }
  }

  async function resendVerification() {
    if (!onResendVerification) return;
    setProfileMessage("");
    try {
      await onResendVerification();
      setProfileMessage("Verification email sent.");
    } catch {
      setProfileMessage("Could not send the verification email. Please try again.");
    }
  }

  const displayName = profile.displayName || user?.displayName || user?.email || t("app.guest");
  const avatarLetter = displayName.charAt(0).toUpperCase();
  const visibleAvatar = profile.customAvatarDataUrl || user?.photoURL;

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="#" aria-label={t("app.name")}>
          <span className="brand-mark">
            <Check size={18} strokeWidth={3} />
          </span>
          <span>
            daymark<span className="brand-period">.</span>
          </span>
        </a>

        <div className="sidebar-label">{t("app.yourSpace")}</div>
        <button
          className="all-tasks-link"
          onClick={() => setSelectedId(data.categories[0]?.id ?? "")}
        >
          <LayoutGrid size={17} />
          <span>{t("app.myCategories")}</span>
          <span className="category-count">{data.categories.length}</span>
        </button>

        <div className="category-heading">
          <span>{t("app.categories")}</span>
          <button
            className="icon-button small"
            aria-label={t("app.addCategory")}
            title={t("app.addCategory")}
            onClick={() => setCategoryFormOpen((open) => !open)}
          >
            {categoryFormOpen ? <X size={15} /> : <Plus size={15} />}
          </button>
        </div>
        {categoryFormOpen && (
          <form className="category-form" onSubmit={addCategory}>
            <input
              autoFocus
              aria-label={t("app.categoryName")}
              placeholder={t("app.categoryName")}
              value={categoryInput}
              onChange={(event) => setCategoryInput(event.target.value)}
              maxLength={32}
            />
            <button type="submit" aria-label={t("app.saveChanges")}>
              <Check size={15} />
            </button>
          </form>
        )}
        <nav className="category-list" aria-label={t("app.categories")}>
          {data.categories.map((category) => (
            <div
              className={`category-row ${selectedId === category.id ? "selected" : ""}`}
              key={category.id}
            >
              <button className="category-select" onClick={() => setSelectedId(category.id)}>
                <span className="category-icon" style={{ color: category.color }}>
                  <CategoryIcon name={category.name} />
                </span>
                <span className="category-name">{category.name}</span>
                <span className="category-task-count">
                  {
                    data.tasks.filter((task) => task.categoryId === category.id && !task.completed)
                      .length
                  }
                </span>
              </button>
              <button
                className="category-delete icon-button"
                aria-label={`Delete ${category.name} category`}
                title={`Delete ${category.name}`}
                onClick={() => deleteCategory(category)}
              >
                <Trash2 size={14} />
              </button>
            </div>
          ))}
          {data.categories.length === 0 && (
            <p className="sidebar-empty">{t("app.createCategory")}</p>
          )}
        </nav>

        <div className="sidebar-bottom">
          <button className="sidebar-settings" onClick={() => setSettingsOpen(true)}>
            <SettingsIcon size={16} />
            <span>{t("settings.title")}</span>
          </button>
          <div className="focus-card">
            <span className="focus-icon">
              <Sparkles size={16} />
            </span>
            <p>{t("app.oneThing")}</p>
            <span>{t("app.makeSpace")}</span>
          </div>
          <button
            className="profile-row"
            aria-expanded={profileOpen}
            aria-label={t("app.accountInfo")}
            onClick={() => setProfileOpen((open) => !open)}
          >
            {visibleAvatar ? (
              <img className="avatar" src={visibleAvatar} alt="" />
            ) : (
              <span className="avatar">{avatarLetter}</span>
            )}
            <span className="profile-details">
              <strong>{displayName}</strong>
              <span>
                {user
                  ? user.emailVerified
                    ? t("app.verified")
                    : t("app.notVerified")
                  : t("app.guestWorkspace")}
              </span>
            </span>
            <ChevronDown size={16} className="profile-more" />
          </button>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div className="breadcrumb">
            <span>{t("app.workspace")}</span>
            <span className="crumb-slash">/</span>
            <strong>{selectedCategory?.name ?? t("app.categories")}</strong>
          </div>
          <div className="topbar-right">
            <span className="today-label">
              {new Intl.DateTimeFormat(undefined, {
                weekday: "short",
                month: "short",
                day: "numeric",
              }).format(new Date())}
            </span>
            <button
              className="backup-button"
              onClick={exportBackup}
              title={t("app.exportBackup")}
              aria-label={t("app.exportBackup")}
            >
              <Download size={15} />
            </button>
            <label
              className="backup-button"
              title={t("app.importBackup")}
              aria-label={t("app.importBackup")}
            >
              <Upload size={15} />
              <input
                type="file"
                accept="application/json,.json"
                aria-label={t("app.importJson")}
                onChange={(event) => {
                  void importBackup(event.currentTarget.files?.[0]);
                  event.currentTarget.value = "";
                }}
              />
            </label>
            <button
              className="topbar-avatar"
              aria-label={t("app.accountInfo")}
              aria-expanded={profileOpen}
              onClick={() => setProfileOpen((open) => !open)}
            >
              {visibleAvatar ? <img src={visibleAvatar} alt="" /> : avatarLetter}
            </button>
            {profileOpen && (
              <div className="profile-menu" role="dialog" aria-label={t("app.accountInfo")}>
                <div className="profile-menu-heading">{t("app.accountInfo")}</div>
                <strong>{displayName}</strong>
                <span>{user?.email ?? t("app.tasksLocal")}</span>
                <span className="account-status">
                  {user
                    ? user.emailVerified
                      ? t("app.emailVerified")
                      : t("app.notVerified")
                    : t("app.guestWorkspace")}
                </span>
                {user && !user.emailVerified && (
                  <button className="profile-menu-action" onClick={() => void resendVerification()}>
                    {t("app.resendVerification")}
                  </button>
                )}
                {profileMessage && (
                  <span className="profile-message" role="status">
                    {profileMessage}
                  </span>
                )}
                <button
                  className="profile-menu-action"
                  onClick={() => {
                    setProfileOpen(false);
                    setSettingsOpen(true);
                  }}
                >
                  {t("settings.title")}
                </button>
                <button
                  className="profile-menu-action"
                  onClick={() => {
                    setProfileOpen(false);
                    if (user) onSignOut?.();
                    else onAccountClick();
                  }}
                >
                  {user ? t("app.signOut") : t("app.signIn")}
                </button>
              </div>
            )}
          </div>
        </header>

        {(storageError || importError) && (
          <div className="data-warning" role="alert">
            <div>{storageError || importError}</div>
            {storageError && (
              <button className="text-button" onClick={exportSavedData}>
                Export saved data for recovery
              </button>
            )}
            {importError && (
              <button className="text-button" onClick={() => setImportError("")}>
                Dismiss
              </button>
            )}
          </div>
        )}

        {selectedCategory ? (
          <section className="workspace">
            <div className="category-overview">
              <div className="category-title-wrap">
                <div className="eyebrow">
                  <span className="eyebrow-dot" style={{ background: selectedCategory.color }} />{" "}
                  CATEGORY
                </div>
                <h1>
                  {selectedCategory.name}
                  <span className="title-period">.</span>
                </h1>
                <p className="overview-subtitle">
                  {categoryTasks.length === 0
                    ? "A fresh start. Add a task to begin."
                    : `${activeTasks.length} ${activeTasks.length === 1 ? "task" : "tasks"} to focus on today`}
                </p>
              </div>
              <div className="progress-card">
                <div className="progress-card-top">
                  <div>
                    <span className="progress-label">{t("app.progress")}</span>
                    <div className="progress-number">
                      <span key={completion} className="progress-value">
                        {completion}
                      </span>
                      <span className="percent-sign">%</span>
                    </div>
                  </div>
                  <div className="progress-ring">
                    <span>
                      {completedTasks.length}
                      <small>/{categoryTasks.length}</small>
                    </span>
                  </div>
                </div>
                <div
                  className="progress-track"
                  role="progressbar"
                  aria-label={`${selectedCategory.name} completion`}
                  aria-valuenow={completion}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  <div
                    className="progress-fill"
                    style={{ width: `${completion}%`, background: selectedCategory.color }}
                  />
                </div>
                <div className="progress-foot">
                  <span>{completedTasks.length} completed</span>
                  <span>{categoryTasks.length} total</span>
                </div>
              </div>
            </div>

            <div className="task-toolbar">
              <div className="section-intro">
                <div className="section-icon">
                  <ListTodo size={18} />
                </div>
                <div>
                  <h2>{t("app.yourTasks")}</h2>
                  <p>{t("app.littleProgress")}</p>
                </div>
              </div>
              <button className="primary-button" onClick={openNewTask}>
                <Plus size={17} /> Add task
              </button>
            </div>

            {activeTasks.length > 0 ? (
              <div className="task-list">
                {activeTasks.map((task) => (
                  <TaskCard
                    key={task.id}
                    task={task}
                    clock={clock}
                    onToggle={() => toggleTask(task.id)}
                    onToggleSubtask={(subtaskId) => toggleSubtask(task.id, subtaskId)}
                    onEdit={() => openEditTask(task)}
                    onDelete={() => deleteTask(task.id)}
                  />
                ))}
              </div>
            ) : (
              <div className="empty-state">
                <div className="empty-illustration">
                  <Check size={25} />
                </div>
                <h3>{categoryTasks.length ? t("app.allCaughtUp") : t("app.makeRoom")}</h3>
                <p>
                  {categoryTasks.length
                    ? "Everything on your list is complete. Enjoy the breathing room."
                    : "Add a task to this category and take it one step at a time."}
                </p>
                <button className="text-button" onClick={openNewTask}>
                  <Plus size={15} /> Add your first task
                </button>
              </div>
            )}

            <section className={`completed-section ${showCompleted ? "is-open" : ""}`}>
              <button
                className="completed-heading"
                onClick={() => setShowCompleted((open) => !open)}
                aria-expanded={showCompleted}
              >
                <span className="completed-heading-left">
                  <span className="completed-icon">
                    <Archive size={15} />
                  </span>
                  <span>{t("app.completed")}</span>
                  <span className="completed-count">{completedTasks.length}</span>
                </span>
                <span className="completed-heading-right">
                  {completedTasks.length > 0 && (
                    <span
                      className="clear-button"
                      onClick={(event) => {
                        event.stopPropagation();
                        clearCompleted();
                      }}
                    >
                      Clear completed
                    </span>
                  )}
                  <ChevronDown size={16} className="completed-chevron" />
                </span>
              </button>
              {showCompleted &&
                (completedTasks.length ? (
                  <div className="task-list completed-list">
                    {completedTasks.map((task) => (
                      <TaskCard
                        key={task.id}
                        task={task}
                        clock={clock}
                        onToggle={() => toggleTask(task.id)}
                        onToggleSubtask={(subtaskId) => toggleSubtask(task.id, subtaskId)}
                        onEdit={() => openEditTask(task)}
                        onDelete={() => deleteTask(task.id)}
                      />
                    ))}
                  </div>
                ) : (
                  <p className="completed-empty">{t("app.finishedTasks")}</p>
                ))}
            </section>
            <div className="page-footer">
              <span>{t("app.footer")}</span>
              <span className="footer-sparkle">✳</span>
            </div>
          </section>
        ) : (
          <div className="no-category-state">
            <div className="empty-illustration">
              <LayoutGrid size={23} />
            </div>
            <h2>{t("app.noCategoryTitle")}</h2>
            <p>{t("app.noCategoryText")}</p>
            <button className="primary-button" onClick={() => setCategoryFormOpen(true)}>
              <Plus size={17} /> Add a category
            </button>
          </div>
        )}
      </main>

      {taskModalOpen && (
        <TaskModal
          categoryId={selectedId}
          task={editingTask}
          onClose={() => {
            setTaskModalOpen(false);
            setEditingTask(null);
          }}
          onSave={saveTask}
        />
      )}
      {settingsOpen && (
        <SettingsPage
          user={user}
          onClose={() => setSettingsOpen(false)}
          onExportWorkspace={exportBackup}
          onExportSavedData={exportSavedData}
          onImportWorkspace={(file) => void importBackup(file)}
          onSignOut={() => {
            setSettingsOpen(false);
            if (user) onSignOut?.();
            else onAccountClick();
          }}
        />
      )}
    </div>
  );
}

function TaskCard({
  task,
  clock,
  onToggle,
  onToggleSubtask,
  onEdit,
  onDelete,
}: {
  task: Task;
  clock: number;
  onToggle: () => void;
  onToggleSubtask: (id: string) => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const { t } = useTranslation();
  const [expanded, setExpanded] = useState(false);
  const doneSubtasks = task.subtasks.filter((subtask) => subtask.completed).length;
  const subtaskProgress = getSubtaskProgress(task);
  const overdue = isOverdue(task.deadline, task.completed, clock);

  return (
    <article className={`task-card ${task.completed ? "task-completed" : ""}`}>
      <button
        className={`task-checkbox ${task.completed ? "checked" : ""}`}
        aria-label={task.completed ? `Mark ${task.title} active` : `Complete ${task.title}`}
        onClick={onToggle}
      >
        {task.completed && <Check size={13} strokeWidth={3} />}
      </button>
      <div className="task-main">
        <div className="task-title-line">
          <button className="task-title" onClick={() => setExpanded((open) => !open)}>
            {task.title}
          </button>
          <div className="task-actions">
            {task.recurrence !== "none" && (
              <span className="recurring-badge" title={`Repeats ${task.recurrence}`}>
                <Repeat2 size={13} />
              </span>
            )}
            <button
              className="task-action"
              aria-label={`Edit ${task.title}`}
              title={t("app.edit")}
              onClick={onEdit}
            >
              <ArrowUpRight size={15} />
            </button>
            <button
              className="task-action delete-task"
              aria-label={`Delete ${task.title}`}
              title={t("app.delete")}
              onClick={onDelete}
            >
              <Trash2 size={14} />
            </button>
          </div>
        </div>
        {task.description && <p className="task-description">{task.description}</p>}
        <div className="task-meta">
          {task.deadline && (
            <span className={`deadline-badge ${overdue ? "overdue" : ""}`}>
              {overdue ? <AlarmClock size={13} /> : <Clock3 size={13} />}
              {overdue ? t("app.overdue") : formatDeadline(task.deadline)}
            </span>
          )}
          {task.subtasks.length > 0 && (
            <button className="subtask-meta" onClick={() => setExpanded((open) => !open)}>
              <span className="subtask-completion">
                {doneSubtasks}/{task.subtasks.length}
              </span>{" "}
              subtasks
              <span className="mini-track">
                <span style={{ width: `${subtaskProgress}%` }} />
              </span>
              <span className="mini-percent">{subtaskProgress}%</span>
            </button>
          )}
        </div>
        {expanded && task.subtasks.length > 0 && (
          <div className="subtask-list">
            {task.subtasks.map((subtask) => (
              <label
                className={`subtask-row ${subtask.completed ? "subtask-done" : ""}`}
                key={subtask.id}
              >
                <input
                  type="checkbox"
                  checked={subtask.completed}
                  onChange={() => onToggleSubtask(subtask.id)}
                />
                <span className="subtask-check">
                  <Check size={10} />
                </span>
                <span>{subtask.title}</span>
              </label>
            ))}
          </div>
        )}
      </div>
    </article>
  );
}

function TaskModal({
  categoryId,
  task,
  onClose,
  onSave,
}: {
  categoryId: string;
  task: Task | null;
  onClose: () => void;
  onSave: (task: Task) => void;
}) {
  const { t } = useTranslation();
  const [title, setTitle] = useState(task?.title ?? "");
  const [description, setDescription] = useState(task?.description ?? "");
  const [deadline, setDeadline] = useState(task?.deadline ?? "");
  const [recurrence, setRecurrence] = useState<Recurrence>(task?.recurrence ?? "none");
  const [subtasks, setSubtasks] = useState(task?.subtasks.map((subtask) => ({ ...subtask })) ?? []);
  const [subtaskInput, setSubtaskInput] = useState("");

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleanedTitle = title.trim();
    if (!cleanedTitle) return;
    onSave({
      id: task?.id ?? createId(),
      categoryId,
      title: cleanedTitle,
      description: description.trim(),
      deadline,
      recurrence,
      completed: task?.completed ?? false,
      subtasks,
      createdAt: task?.createdAt ?? Date.now(),
      occurrenceOf: task?.occurrenceOf,
    });
  }

  function addSubtask() {
    const cleanedTitle = subtaskInput.trim();
    if (!cleanedTitle) return;
    setSubtasks((current) => [
      ...current,
      { id: createId(), title: cleanedTitle, completed: false },
    ]);
    setSubtaskInput("");
  }

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        className="task-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="task-modal-title"
      >
        <div className="modal-header">
          <div>
            <span className="modal-eyebrow">{task ? t("app.makeChange") : t("app.newTask")}</span>
            <h2 id="task-modal-title">{task ? t("app.editTask") : t("app.addTask")}</h2>
          </div>
          <button className="icon-button modal-close" onClick={onClose} aria-label={t("app.close")}>
            <X size={18} />
          </button>
        </div>
        <form onSubmit={submit}>
          <label className="field-label" htmlFor="task-title">
            {t("app.taskName")}
          </label>
          <input
            id="task-title"
            className="form-input title-input"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder={t("app.taskPlaceholder")}
            maxLength={120}
            autoFocus
            required
          />
          <label className="field-label" htmlFor="task-description">
            {t("app.description")} <span>{t("app.optional")}</span>
          </label>
          <textarea
            id="task-description"
            className="form-input description-input"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder={t("app.descriptionPlaceholder")}
            rows={3}
            maxLength={500}
          />
          <div className="form-two-col">
            <div>
              <label className="field-label" htmlFor="task-deadline">
                {t("app.dueDate")} <span>{t("app.optional")}</span>
              </label>
              <input
                id="task-deadline"
                className="form-input"
                type="datetime-local"
                value={deadline}
                onChange={(event) => setDeadline(event.target.value)}
              />
            </div>
            <div>
              <label className="field-label" htmlFor="task-recurrence">
                {t("app.recurrence")}
              </label>
              <select
                id="task-recurrence"
                className="form-input"
                value={recurrence}
                onChange={(event) => setRecurrence(event.target.value as Recurrence)}
              >
                <option value="none">{t("app.none")}</option>
                <option value="daily">{t("app.daily")}</option>
                <option value="weekly">{t("app.weekly")}</option>
                <option value="monthly">{t("app.monthly")}</option>
              </select>
            </div>
          </div>
          <div className="field-label subtask-field-label">
            {t("app.subtasks")} <span>{t("app.optional")}</span>
          </div>
          {subtasks.length > 0 && (
            <div className="modal-subtasks">
              {subtasks.map((subtask) => (
                <div className="modal-subtask-row" key={subtask.id}>
                  <span className="modal-subtask-dot">
                    <Check size={10} />
                  </span>
                  <span>{subtask.title}</span>
                  <button
                    type="button"
                    aria-label={`Remove ${subtask.title}`}
                    onClick={() =>
                      setSubtasks((current) => current.filter((item) => item.id !== subtask.id))
                    }
                  >
                    <X size={14} />
                  </button>
                </div>
              ))}
            </div>
          )}
          <div className="add-subtask-form">
            <input
              value={subtaskInput}
              onChange={(event) => setSubtaskInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  addSubtask();
                }
              }}
              placeholder={t("app.addStep")}
              maxLength={100}
              aria-label={t("app.subtaskName")}
            />
            <button type="button" onClick={addSubtask} disabled={!subtaskInput.trim()}>
              <Plus size={15} /> {t("app.add")}
            </button>
          </div>
          <div className="modal-actions">
            <button type="button" className="secondary-button" onClick={onClose}>
              {t("app.cancel")}
            </button>
            <button type="submit" className="primary-button" disabled={!title.trim()}>
              {task ? t("app.saveChanges") : t("app.createTask")} <ArrowUpRight size={15} />
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

export default App;
