const Project = require('../model/Project');
const Task = require('../model/Task');
const ContentTask = require('../model/Content');
const { ensureDeck, deckView, activity } = require('../services/deck');

exports.dashboardOverview = async (req, res, next) => {
  try {
    const now = new Date();
    const [deck, projects, projectCount, tasks, taskCount, content, contentCount, week] = await Promise.all([
      ensureDeck(now).then(deck => deckView(deck, now)),
      Project.find().sort({ updatedAt: -1 }).limit(3).lean(),
      Project.countDocuments(),
      Task.find({ status: { $ne: 'completed' } }).sort({ updatedAt: -1 }).limit(3).select('title steps status').lean(),
      Task.countDocuments({ status: { $ne: 'completed' } }),
      ContentTask.find({ status: { $ne: 'Completed' } }).sort({ updatedAt: -1 }).limit(3).select('title status associatedType').lean(),
      ContentTask.countDocuments({ status: { $ne: 'Completed' } }),
      activity(now)
    ]);
    res.json({ success: true, deck, week, projects: projects.map(p => {
      const steps = (p.modules || []).flatMap(m => m.steps || []);
      const completed = steps.filter(s => s.isCompleted).length;
      return { _id: p._id, title: p.title, progress: steps.length ? Math.round(completed / steps.length * 100) : 0 };
    }), tasks, content, counts: { projects: projectCount, tasks: taskCount, content: contentCount } });
  } catch (error) { next(error); }
};
