---
title: Scatterplot
description: Visualize and analyze bivariate data with regression tools
---

```{anywidget} ../../widgets/scatterplot/dist/widget.mjs
{
  "data": {
    "cities": "https://sticigui.github.io/sticigui-data/cities.json",
    "ccv": "https://sticigui.github.io/sticigui-data/ccv.json",
    "gmat": "https://sticigui.github.io/sticigui-data/gmat.json"
  },
  "x_var": "Population (1000s)",
  "y_var": "Unemployed per 1000",
  "show_regression": true
}
```

This widget lets you study the relationship between pairs of variables using scatterplots, the correlation coefficient, the graph of averages, linear regression, and residual plots.

You can select one of three data sets using the drop-down menu: cities (homelessness, unemployment and vacancy rates for 50 US cities), ccv (vehicle emissions tests) and gmat (GMAT scores and grades of MBA students). The next two menus select the variable to plot on the Y axis and the variable to plot on the X axis.

The point of averages is plotted in red. The checkboxes plot lines 1 SD from the point of averages (**SDs**), the **SD Line**, the **Graph of Averages** (yellow squares, the average of Y in each of nine equal strips of X, at the middle of the strip) and the **Regression Line**, and switch from the scatterplot to a residual plot (**Plot Residuals**). The correlation coefficient r is shown above the plot.

You can add points by clicking in the scatterplot, or by typing their X and Y values into the **Add point** boxes. Added points are shown in green; they are used in r and the lines only when **Use Added Points** is checked. **Clear Added Points** removes them.

**List Data** lists the current dataset below the graph. Pointing at a row enlarges its point in yellow; checking a row's box (or clicking the row) keeps its point enlarged and marked, so you can find particular cases in the scatterplot. **Univariate Stats** pops up summary statistics for each variable, always for the original data. The coordinates of the mouse pointer are given just below the graph.

## Given points

A page can give the points directly, as lists of X and Y values. Then there are no menus of variables, and no List Data or Univariate Stats.

```{anywidget} ../../widgets/scatterplot/dist/widget.mjs
{
  "title": "Faux Data",
  "x": [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
  "y": [3.1, 2.4, 4.8, 4.1, 6.3, 5.2, 7.9, 6.6, 8.4, 9.7, 8.8, 11.2],
  "add_points": false,
  "sd_lines_control": false,
  "graph_of_averages_control": false,
  "show_r": false
}
```

## Generated points

Given `n` and `r`, the widget draws `n` points whose correlation coefficient is exactly `r`, with controls to change them. The [correlation widget](correlation.md) is this widget with r and n given defaults.

```{anywidget} ../../widgets/scatterplot/dist/widget.mjs
{
  "title": "Football-shaped scatterplot",
  "n": 100,
  "r": 0.8,
  "r_controls": false,
  "add_points": false,
  "sd_lines_control": false,
  "sd_line_control": false,
  "graph_of_averages_control": false,
  "regression_control": false,
  "residuals_control": false
}
```

## Settings

Each setting can be given under its own name or under the name the original SticiGui used, so a textbook page's
`new Stici_Scatterplot('id', {...})` call can pass its parameters unchanged. Numbers and booleans may be given as
strings.

| Setting | Original name | Values | Default |
|---|---|---|---|
| `files` | `files` | a list of URLs of data files, offered in a menu named by their file names | |
| `data` | | rows (objects, or a header row and rows of values), a URL, or an object of named datasets, each rows or a URL | |
| `x`, `y` | `x`, `y` | the points' X and Y values, lists of the same length | |
| `n`, `r` | `n`, `r` | generate `n` points (at most 200) whose correlation is exactly `r` | |
| `x_var`, `y_var` | `Xinit`, `Yinit` | the variables to plot first | the fourth and third fields |
| `show_sd_lines` | `showSDs` | show the SDs at first | `false` |
| `show_sd_line` | `showSdLine` | show the SD line at first | `false` |
| `show_graph_of_averages` | `showGraphOfAve` | show the graph of averages at first | `false` |
| `show_regression` | `showRegress` | show the regression line at first | `false` |
| `show_residuals` | `showResiduals` | start with the residual plot | `false` |
| `sd_lines_control` | `sdButton` | show the **SDs** checkbox | `true` |
| `sd_line_control` | `sdLineButton` | show the **SD Line** checkbox | `true` |
| `graph_of_averages_control` | `graphAveButton` | show the **Graph of Averages** checkbox | `true` |
| `regression_control` | `regressButton` | show the **Regression Line** checkbox | `true` |
| `residuals_control` | `residualsButton` | show the **Plot Residuals** checkbox | `true` |
| `add_points` | `addPoints` | let the reader add points | `true` |
| `include_added_points` | | use added points in r and the lines | `false` |
| `show_r` | `showR` | show the correlation coefficient | `true` |
| `r_controls` | `showRBar` | for generated points, show the r and n controls (the r control only with `show_r`); without them r is not shown | `true` |
| `graph_of_averages_bins` | `graphOfAvePoints` | the number of strips in the graph of averages | 9 |
| `show_point_of_averages` | | plot the point of averages | `true` |
| `title` | `title` | a heading above the widget | none |
| `seed` | | seed for generated points | 42 |

The data comes from `files` or `data` if given, otherwise from `n` and `r` if either is given, otherwise from `x`
and `y`, as in the original. Data files may be in the original's format (`Java/Data/*.json`): a header row of field
names, then a row of values for each case. A field whose name contains `//`, such as `//state`, is a label, listed
by List Data but not offered as a variable.

Where the original differs:

- With `showR: false`, the original still showed r for generated points, in the box beside its r slider; problems
  that ask the reader to guess r pass `showR: false`. Here the r control is hidden too.
- The original's generated points had a correlation slightly smaller than `r` about half of the time. Here it is
  exactly `r`.
- The original ignored `addPointsButton`, `residualButton`, `sdButtons` and `urlBox`, which some pages pass. They are
  ignored here too.
