---
title: "Creating New Themes"
linkTitle: "Creating New Themes"
weight: 10
description: >
  How to create and contribute with new themes
---

Themes in Navidrome are simple [Material-UI themes](https://material-ui.com/customization/theming/). They are basic JS 
objects, that allow you to override almost every visual aspect of Navidrome's UI.

## Steps to create a new theme:

1) Create a new JS file in the `ui/src/themes` folder that exports an object containing your theme. Create 
the theme based on the ReactAdmin/Material UI documentation below. 
See the existing themes for examples. 
2) Add a `themeName` property to your theme. This will be displayed in the theme selector
3) Add your new theme to the `ui/src/themes/index.js` file
4) Start the application, your new theme should now appear as an option in the theme selector

## Including your theme in Navidrome

Share your theme in [Discussions → Ideas](https://github.com/navidrome/navidrome/discussions/categories/ideas) first, with 
lots of screenshots and a link to the branch in your fork. Navidrome only accepts pull requests for 
[approved issues](https://github.com/navidrome/navidrome/blob/master/CONTRIBUTING.md#agree-on-the-change-before-implementation), so please 
wait for the approval before you open one.

Before submitting the pull request, please test your theme thoroughly and make sure 
it is formatted with the [Prettier](https://prettier.io/) rules found in the project (`ui/src/.prettierrc.js`).

## Resources for Material-UI theming

* Start reading [ReactAdmin documentation](https://marmelab.com/react-admin/Theming.html#writing-a-custom-theme)
* Color Tool: https://material-ui.com/customization/color/#official-color-tool  
