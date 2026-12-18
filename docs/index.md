---
title: SticiGui Interactive Widgets
---

This repository contains a collection of interactive widgets to help the reader explore statistical concepts through hands-on visualization and experimentation. These widgets are part of [SticiGui](https://www.stat.berkeley.edu/~start/SticiGui), an interactive statistics textbook developed by Philip Stark. The original widgets have been reimagined as modern web components using anywidget.

## Features

- Interactively adjust parameters and see results update in real-time
- Built with ES modules, D3.js, and web standards
- Seeded random number generators for consistent results

## Using the Widgets

### In MyST Markdown

````markdown
```{anywidget} ./sticigui-widgets/widgets/binhist/dist/widget.mjs
{
  "n": 10,
  "p": 0.5,
  "lo": 2.5,
  "hi": 7.5
}
```
````

### In HTML

```html
<script type="module">
  import widget from './sticigui-widgets/widgets/binhist/dist/widget.mjs';
  widget.render({ model, el: document.getElementById('container') });
</script>
```

## Widgets

### Distributions

::::{grid} 1 1 2 3

:::{card} Binomial Histogram
:link: widgets/binhist.md
Binomial distribution probability mass function with optional normal approximation overlay.
:::

:::{card} Distribution Viewer
:link: widgets/distribution-viewer.md
Normal, t, chi-square, and F distributions with adjustable parameters.
:::

:::{card} Normal Approximation
:link: widgets/norm-approx.md
A histogram and the normal curve that approximates it.
:::

::::

### Data Visualization

::::{grid} 1 1 2 3

:::{card} Histogram
:link: widgets/histogram.md
Histograms of data, the binomial distribution or given counts, with the area of a range and the normal curve.
:::

:::{card} Scatterplot
:link: widgets/scatterplot.md
Scatterplots of data files or given points, with SD lines, the graph of averages, regression lines and residual plots.
:::

:::{card} Correlation
:link: widgets/correlation.md
Scatterplots of generated points whose correlation coefficient is exactly r.
:::

::::

### Inference

::::{grid} 1 1 2 3

:::{card} Confidence Intervals
:link: widgets/confidence-intervals.md
Repeated sampling simulation showing confidence interval coverage rates.
:::

:::{card} Sampling Distribution
:link: widgets/sampling-dist.md
Sampling distributions of the sample sum, mean, t, S² and chi-squared statistic.
:::

::::

### Probability

::::{grid} 1 1 2 3

:::{card} Venn Diagram
:link: widgets/venn.md
Probability visualization with two or three draggable sets.
:::

:::{card} Probability Calculator
:link: widgets/prob-calc.md
Compute probabilities and quantiles for common distributions.
:::

::::

### Simulations

::::{grid} 1 1 2 3

:::{card} Law of Large Numbers
:link: widgets/lln.md
Convergence of sample proportion to true probability.
:::

::::

### Calculators

::::{grid} 1 1 2 3

:::{card} Statistics Calculator
:link: widgets/stats-calc.md
Scientific calculator with combinatorics and statistical functions.
:::

::::

