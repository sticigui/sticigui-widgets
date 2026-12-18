---
title: Probability Calculator
description: The chance that a random variable is in a range, for nine distributions
---

```{anywidget} ../../widgets/prob-calc/dist/widget.mjs
{
  "distribution": "Normal",
  "params": {
    "mean": 100,
    "SD": 15
  },
  "use_lo": true,
  "lo": 85,
  "use_hi": true,
  "hi": 115
}
```

This tool lets you calculate the probability that a random variable X is in a specified range, for a variety of probability distributions for X: the normal distribution, the binomial distribution with parameters n and p, the chi-square distribution, the exponential distribution, the geometric distribution, the hypergeometric distribution, the negative binomial distribution, the Poisson distribution, and Student's t -distribution.

## Description of Controls

The first choice box lets you select a probability distribution. Depending on the distribution you select, text areas will appear for you to enter the values of the parameters of the distribution. Parameters that are probabilities ( e.g., the chance of success in each trial for a binomial distribution) can be entered either as decimal numbers between 0 and 1, or as percentages. If you enter a probability as a percentage, be sure to include the percent sign (%) after the number.

The check boxes and corresponding text entry areas let you constrain the range of values for which to find the probability. If a box is not checked, there is no constraint in that direction. For example if the box in front of >= is not checked, the lower limit of the range of values for which the probability is calculated is minus infinity; if the box in front of <= is not checked, the upper limit of the range of values for which the probability is calculated is infinity. When a box is checked, the value in the corresponding text area limits the range of possibilities for which the probability is calculated.

The tool also shows the expected value and standard error of the distribution.

The geometric distribution is that of the number of draws until the first success, and the negative binomial that
of the number of draws until the rth success, as in the textbook's chapter on random variables. In the
hypergeometric distribution, G of the N tickets in the box are successes, and n are drawn without replacement. The
exponential and Poisson distributions are given by their means.

A page can offer only some of the distributions:

```{anywidget} ../../widgets/prob-calc/dist/widget.mjs
{
  "distributions": [["Hypergeometric", ["N", "G", "n"]]]
}
```

## Settings

Each setting can be given under its own name or under the name the original SticiGui used, so a textbook page's
`new distCalc('id', {...})` call can pass its parameters unchanged.

| Setting | Original name | Values | Default |
|---|---|---|---|
| `distributions` | `distributions` | the distributions to offer, in order: names, or the original's `[name, [parameters]]` pairs, from Binomial, Geometric, Negative Binomial, Hypergeometric, Normal, Student t, Chi-square, Exponential and Poisson | all nine |
| `distribution` | | the distribution chosen at first | the first offered |
| `params` | | parameter values at first, by name: `n`, `p`, `r`, `N`, `G`, `mean`, `SD`, `df`; probabilities may be percentages, `"50%"` | none |
| `use_lo`, `lo` | | whether the lower limit applies, and its value | `false`, 0 |
| `use_hi`, `hi` | | whether the upper limit applies, and its value | `false`, 0 |
| `show_expect` | `showExpect` | show E(X) and SE(X) | `true` |
| `digits` | `digits` | the chance shows `digits` − 3 decimal places of a percent | 8 |
| `param_digits` | `paramDigits` | decimal places of E(X) and SE(X) | 4 |
| `title` | | a heading above the widget | none |

Where the original differs:

- For the Poisson distribution, the original left X = lo out of "X ≥ lo", and its cumulative probabilities were
  wrong (each term was divided by k! rather than m!). Here they are right.
- The original gave no answer for limits between whole numbers for the geometric, negative binomial,
  hypergeometric and Poisson distributions. Here "X ≥ 2.5" means X ≥ 3, as it did for the binomial.
- For the exponential distribution, the original gave negative chances below 0. Here there is no chance below 0.
