---
title: Scatterplot
description: Visualize and analyze bivariate data with regression tools
---

```{anywidget} ../../widgets/scatterplot/dist/widget.mjs
{
  "data": {
    "cities": "../../public-data/cities.json",
    "ccv": "../../public-data/ccv.json",
    "gmat": "../../public-data/gmat.json"
  },
  "x_var": "Population (1000s)",
  "y_var": "Unemployed per 1000",
  "show_regression": true,
  "show_residuals": false,
  "show_graph_of_averages": false,
  "include_added_points": true
}
```

This widget lets you study the relationship between pairs of variables using scatterplots , the correlation coefficient , the graph of averages , linear regression , and residual plots .

You can select one of three data sets using the drop-down menu: cities (homelessness, unemployment and vacancy rates for 50 US cities), ccv (vehicle emissions tests) and gmat (GMAT scores and grades of MBA students).

The next two choice boxes let you select which variable in the selected data set to plot on the X axis, and which to plot on the Y axis.

The buttons should be self-explanatory. They let you plot 1 SD from the point of averages , which is plotted in red; plot the SD Line , the graph of averages (yellow squares), and the regression line , list the current dataset below the graph (List Data), pop up a window containing summary statistics for each variable, and toggle from a scatterplot of the data to a residual plot , use or ignore points you have added by clicking on the graph, and clear points you added previously by clicking on the graph. (The univariate summary statistics are always for the original data; they do not include any points you have added.) You can also add a point by typing its x and y values into the Add point boxes. You can find the X and Y values for any point by positioning the mouse cursor over it: the coordinates of the cursor are given just below the graph. In the List Data table, pointing at a row enlarges its point in yellow; checking a row's box (or clicking the row) keeps its point enlarged and marked, so you can find particular cases in the scatterplot.
