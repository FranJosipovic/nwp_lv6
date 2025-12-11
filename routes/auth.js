var express = require("express");
var router = express.Router();
var User = require("../models/User");

/* GET signin page */
router.get("/signin", function (req, res, next) {
  if (req.session.userId) {
    return res.redirect("/");
  }
  res.render("auth/signin", { title: "Sign In", error: null });
});

/* POST signin */
router.post("/signin", async function (req, res, next) {
  try {
    const { mail, password } = req.body;
    const user = await User.findOne({ mail });

    if (!user) {
      return res.render("auth/signin", {
        title: "Sign In",
        error: "Invalid email or password",
      });
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.render("auth/signin", {
        title: "Sign In",
        error: "Invalid email or password",
      });
    }

    req.session.userId = user._id;
    req.session.userName = user.name;
    req.session.save(() => {
      res.redirect("/");
    });
  } catch (err) {
    next(err);
  }
});

/* GET signup page */
router.get("/signup", function (req, res, next) {
  if (req.session.userId) {
    return res.redirect("/");
  }
  res.render("auth/signup", { title: "Sign Up", error: null });
});

/* POST signup */
router.post("/signup", async function (req, res, next) {
  try {
    const { name, surname, mail, password, confirmPassword } = req.body;

    if (password !== confirmPassword) {
      return res.render("auth/signup", {
        title: "Sign Up",
        error: "Passwords do not match",
      });
    }

    const existingUser = await User.findOne({ mail });
    if (existingUser) {
      return res.render("auth/signup", {
        title: "Sign Up",
        error: "Email already registered",
      });
    }

    const user = new User({ name, surname, mail, password });
    await user.save();

    req.session.userId = user._id;
    req.session.userName = user.name;
    req.session.save(() => {
      res.redirect("/");
    });
  } catch (err) {
    next(err);
  }
});

/* GET signout */
router.get("/signout", function (req, res, next) {
  req.session.destroy();
  res.redirect("/signin");
});

module.exports = router;
