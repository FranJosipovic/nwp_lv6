var express = require("express");
var router = express.Router();
var Project = require("../models/Project");
var User = require("../models/User");
var Task = require("../models/Task");
require("../models/CompletedJob");

/* GET projects listing. */
router.get("/", async function (req, res, next) {
  try {
    const userId = req.session.userId;

    let myProjects = [];
    let participatingProjects = [];

    if (userId) {
      // Projects where current user is the owner (not finished)
      myProjects = await Project.find({
        owner: userId,
        finished: { $ne: true },
      })
        .populate("owner")
        .populate("participants")
        .populate("tasks")
        .populate("completed_jobs");

      // Projects where current user is a participant but not owner (not finished)
      participatingProjects = await Project.find({
        participants: userId,
        owner: { $ne: userId },
        finished: { $ne: true },
      })
        .populate("owner")
        .populate("participants")
        .populate("tasks")
        .populate("completed_jobs");
    }

    res.render("projects/index", {
      title: "Projects",
      myProjects: myProjects,
      participatingProjects: participatingProjects,
    });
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

/* GET archive page - finished projects */
router.get("/archive", async function (req, res, next) {
  try {
    const userId = req.session.userId;

    let myFinishedProjects = [];
    let participatingFinishedProjects = [];

    if (userId) {
      // Finished projects where current user is the owner
      myFinishedProjects = await Project.find({ owner: userId, finished: true })
        .populate("owner")
        .populate("participants")
        .populate("tasks")
        .populate("completed_jobs");

      // Finished projects where current user is a participant but not owner
      participatingFinishedProjects = await Project.find({
        participants: userId,
        owner: { $ne: userId },
        finished: true,
      })
        .populate("owner")
        .populate("participants")
        .populate("tasks")
        .populate("completed_jobs");
    }

    res.render("projects/archive", {
      title: "Project Archive",
      myFinishedProjects: myFinishedProjects,
      participatingFinishedProjects: participatingFinishedProjects,
    });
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

    const isOwner = project.owner._id.equals(req.session.userId);
    const isParticipant = project.participants.some((p) =>
      p._id.equals(req.session.userId)
    );

    res.render("projects/show", {
      title: project.title,
      project: project,
      availableUsers: availableUsers,
      isOwner: isOwner,
      isParticipant: isParticipant,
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

    const isOwner = project.owner.equals(req.session.userId);
    const isParticipant = project.participants.some((p) =>
      p.equals(req.session.userId)
    );

    if (!isOwner && !isParticipant) {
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

    const isOwner = project.owner.equals(req.session.userId);
    const isParticipant = project.participants.some((p) =>
      p.equals(req.session.userId)
    );

    if (!isOwner && !isParticipant) {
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

/* POST finish project */
router.post("/:id/finish", async function (req, res, next) {
  try {
    const project = await Project.findById(req.params.id);

    if (!project || !project.owner.equals(req.session.userId)) {
      return res.redirect("/projects");
    }

    project.finished = true;
    await project.save();

    res.redirect("/projects/archive");
  } catch (err) {
    next(err);
  }
});

module.exports = router;
