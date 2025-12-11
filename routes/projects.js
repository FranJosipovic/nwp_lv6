var express = require("express");
var router = express.Router();
var Project = require("../models/Project");
var User = require("../models/User");
var Task = require("../models/Task");
require("../models/CompletedJob");

/* GET projects listing. */
router.get("/", async function (req, res, next) {
  try {
    const projects = await Project.find()
      .populate("owner")
      .populate("participants")
      .populate("tasks")
      .populate("completed_jobs");
    res.render("projects/index", { title: "Projects", projects: projects });
  } catch (err) {
    next(err);
  }
});

/* GET new project form. */
router.get("/new", async function (req, res, next) {
  try {
    const users = await User.find({ _id: { $ne: req.session.userId } });
    res.render("projects/new", { title: "Create New Project", users: users });
  } catch (err) {
    next(err);
  }
});

/* POST create new project. */
router.post("/", async function (req, res, next) {
  try {
    let participants = [];
    if (req.body.participants) {
      participants = Array.isArray(req.body.participants)
        ? req.body.participants
        : [req.body.participants];
    }

    const project = new Project({
      title: req.body.title,
      description: req.body.description,
      price: req.body.price,
      start_date: req.body.start_date,
      end_date: req.body.end_date,
      owner: req.session.userId,
      completed_jobs: [],
      tasks: [],
      participants: participants,
    });
    await project.save();
    res.redirect("/projects");
  } catch (err) {
    next(err);
  }
});

/* GET single project detail */
router.get("/:id", async function (req, res, next) {
  try {
    const project = await Project.findById(req.params.id)
      .populate("owner")
      .populate("participants")
      .populate({ path: "tasks", populate: { path: "assignedTo" } })
      .populate("completed_jobs");

    if (!project) {
      return res.redirect("/projects");
    }

    const allUsers = await User.find({ _id: { $ne: req.session.userId } });
    const availableUsers = allUsers.filter(
      (u) => !project.participants.some((p) => p._id.equals(u._id))
    );

    res.render("projects/show", {
      title: project.title,
      project: project,
      availableUsers: availableUsers,
      isOwner: project.owner._id.equals(req.session.userId),
    });
  } catch (err) {
    next(err);
  }
});

/* POST add participant to project */
router.post("/:id/participants", async function (req, res, next) {
  try {
    const project = await Project.findById(req.params.id);

    if (!project.owner.equals(req.session.userId)) {
      return res.redirect("/projects/" + req.params.id);
    }

    if (req.body.userId && !project.participants.includes(req.body.userId)) {
      project.participants.push(req.body.userId);
      await project.save();
    }
    res.redirect("/projects/" + req.params.id);
  } catch (err) {
    next(err);
  }
});

/* POST remove participant from project */
router.post(
  "/:id/participants/:userId/remove",
  async function (req, res, next) {
    try {
      const project = await Project.findById(req.params.id);

      if (!project.owner.equals(req.session.userId)) {
        return res.redirect("/projects/" + req.params.id);
      }

      project.participants = project.participants.filter(
        (p) => !p.equals(req.params.userId)
      );
      await project.save();
      res.redirect("/projects/" + req.params.id);
    } catch (err) {
      next(err);
    }
  }
);

/* POST add task to project */
router.post("/:id/tasks", async function (req, res, next) {
  try {
    const project = await Project.findById(req.params.id);

    if (!project.owner.equals(req.session.userId)) {
      return res.redirect("/projects/" + req.params.id);
    }

    const task = new Task({
      title: req.body.title,
      description: req.body.description,
      project: project._id,
      assignedTo: req.body.assignedTo || null,
    });
    await task.save();

    project.tasks.push(task._id);
    await project.save();

    res.redirect("/projects/" + req.params.id);
  } catch (err) {
    next(err);
  }
});

/* POST toggle task completion */
router.post("/:id/tasks/:taskId/toggle", async function (req, res, next) {
  try {
    const task = await Task.findById(req.params.taskId);
    if (task) {
      task.completed = !task.completed;
      await task.save();
    }
    res.redirect("/projects/" + req.params.id);
  } catch (err) {
    next(err);
  }
});

/* POST delete task */
router.post("/:id/tasks/:taskId/delete", async function (req, res, next) {
  try {
    const project = await Project.findById(req.params.id);

    if (!project.owner.equals(req.session.userId)) {
      return res.redirect("/projects/" + req.params.id);
    }

    await Task.findByIdAndDelete(req.params.taskId);
    project.tasks = project.tasks.filter((t) => !t.equals(req.params.taskId));
    await project.save();

    res.redirect("/projects/" + req.params.id);
  } catch (err) {
    next(err);
  }
});

/* POST delete project */
router.post("/:id/delete", async function (req, res, next) {
  try {
    const project = await Project.findById(req.params.id);

    if (!project || !project.owner.equals(req.session.userId)) {
      return res.redirect("/projects");
    }

    // Delete all tasks associated with the project
    await Task.deleteMany({ project: project._id });

    // Delete the project
    await Project.findByIdAndDelete(req.params.id);

    res.redirect("/projects");
  } catch (err) {
    next(err);
  }
});

module.exports = router;
