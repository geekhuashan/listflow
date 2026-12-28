// Package inbox decides Listflow Inbox membership. An open, live task is in
// Inbox when neither it nor a known ancestor is in a project. Dates, time
// sectors, deadlines and labels do not move a task out of Inbox. Scheduling
// is independent and a task may appear in both Inbox and a calendar view.
// The rule uses only synced fields. The Go and web implementations share
// web/src/lib/inbox.vectors.json.
package inbox

// Task is the part of a task the rule reads.
type Task struct {
	// ProjectID is "" for a task without a project.
	ProjectID string
	// HasDue reports a do-on date.
	HasDue bool
	// Start is "", a date (YYYY-MM-DD) or "someday".
	Start     string
	Completed bool
	Deleted   bool
	// ParentID is "" for a top-level task.
	ParentID string
	// Sector is "" or the task's time sector (OpenSpec change time-sectors).
	Sector string
}

// ParentOf finds a task by id, to walk a subtask's parents; false when it is not known.
type ParentOf func(id string) (Task, bool)

// maxDepth bounds the walk up the parents (a guard against a cycle in synced data).
const maxDepth = 64

// Scheduled reports whether the task has a do-on date, a start date, is in
// Someday or has a time sector.
func Scheduled(t Task) bool {
	return t.HasDue || t.Start != "" || t.Sector != ""
}

// Placed reports whether the task belongs to a project outside the Inbox.
func Placed(t Task) bool {
	return t.ProjectID != ""
}

// IsTask reports whether the task is in the Inbox. With parentOf, a subtask is left
// out when any parent it can find is placed (whether that parent is open, done or
// deleted); a parent that is not found ends the walk. parentOf may be nil.
func IsTask(t Task, parentOf ParentOf) bool {
	if t.Completed || t.Deleted || Placed(t) {
		return false
	}
	parent := t.ParentID
	for depth := 0; parent != "" && parentOf != nil && depth < maxDepth; depth++ {
		p, ok := parentOf(parent)
		if !ok {
			break
		}
		if Placed(p) {
			return false
		}
		parent = p.ParentID
	}
	return true
}
