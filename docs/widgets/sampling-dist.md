---
title: Sampling Distribution
description: Visualize the Central Limit Theorem through repeated sampling
---

```{anywidget} ../../widgets/sampling-dist/dist/widget.mjs
{
  "statistic": "mean",
  "population": "uniform",
  "sample_size": 30,
  "samples_per_click": 100,
  "bins": 50,
  "curve": "normal",
  "replace_control": true,
  "population_control": true,
  "seed": 456
}
```

This widget illustrates the sampling distribution of a statistic by simulating the sampling distribution of five common statistics: the sample sum, the sample mean, the sample t statistic, S{sup}`2` (the sample variance), and the chi-squared statistic.

Each time you press **Take Sample**, a (pseudo-) random sample is drawn from a population of numbers, and the statistic is computed from the sample. A histogram displays the history of values of the statistic as you take more and more samples; the display also shows the mean and SD of the sample values of the statistic. With the sample sum, sample mean, sample t and S{sup}`2`, there are three choices for the population from which to draw each sample: the list of numbers in the box, a uniform distribution on 0 to 1, and a normal distribution with mean 0 and SD 1. With the chi-squared statistic, the box contains the category probabilities for the population: each number in the box stands for a category of outcome, and its value is the probability of that outcome. (The numbers are renormalized to sum to 1 when the chi-squared statistic is selected.)

The sample sum is the sum of a random sample from a population. The sample mean is the usual average of a random sample: the sample sum divided by the number of numbers in the sample (the sample size). S{sup}`2` is the sum of the squares of the deviations of a random sample from its sample mean, divided by (sample size − 1).

Suppose we have a random sample of size $n$; denote the data by $X_1, X_2, \ldots, X_n$. Then the sample sum is

$$
X_1 + X_2 + \cdots + X_n,
$$

the sample mean is

$$
M = (X_1 + X_2 + \cdots + X_n)/n,
$$

S{sup}`2` is

$$
S^2 = \frac{(X_1 - M)^2 + (X_2 - M)^2 + \cdots + (X_n - M)^2}{n - 1},
$$

and the sample t statistic is

$$
t = \frac{M - \mu}{S/\sqrt{n}},
$$

where $\mu$ is the population mean. (t is undefined when $S = 0$; the widget counts those samples but leaves them out of the histogram.)

The sample mean is a statistic commonly used to estimate the mean of a population. It is an unbiased estimator of the population mean. The square root of S{sup}`2` is commonly used to estimate the standard deviation of a population. S{sup}`2` is an unbiased estimator of the square of the population standard deviation; in general, $S$ is a biased estimator of the population standard deviation.

The blue histogram shows the distribution of the numbers in the population, initially the box with the five numbers 0, 1, 2, 3 and 4. When you press **Take Sample**, the computer draws a pseudo-random sample with replacement from the population, computes the statistic, and plots the histogram of the results in green. As you take more samples, the green histogram evolves, showing the distribution of the results. The value of the sample sum or sample mean is random, because it depends on the random sample. It is not the same every time a sample is drawn.

The two histograms use the same bins, so they can be compared directly. If you set the sample size to 1, the sample mean is just the number drawn, and as you sample repeatedly the green histogram reproduces the blue one. This is not terribly interesting.

What is more interesting is what happens when you increase the sample size. If you increase the sample size, the variability of the sample mean gets smaller, and the shape of the green histogram looks more nearly normal as you sample repeatedly. You can speed things up by taking more than one sample at a time, with the **Take samples** box. Another box controls the number of bins in the histograms (at most 100). You will probably get the clearest impression by using many bins.

The sum or mean of draws from a box can take only certain evenly spaced values: for instance, the sum of draws from a box of 0s and 1s is a whole number. There, the widget makes each bin hold the same number of possible values, so the number of bins can differ from the number you ask for. Otherwise, some bins would hold more possible values than others, or none, and the histogram would have gaps and spikes that come from the bins, not from the samples.

To notice:

- The average of the sample means gets close to the population mean as you take more and more samples. This illustrates that the sample mean is an unbiased estimator of the population mean.
- The variability of the sample mean, as measured by its standard error (SE), is smaller for larger sample sizes. It shrinks like the square root of the sample size. This is an illustration of the square-root law.
- If the sample size is large, the histograms of the sample mean and sample sum approach the normal curve as you take more samples, even though the histogram of the population isn't even vaguely shaped like a normal curve. (Choose **Normal Curve** to superpose the corresponding normal curve.) This is an illustration of the central limit theorem.

## More detail

The sample mean of a random sample from a population is an estimator of the mean of the population. The sample mean is a random variable, because its value depends on what the particular random sample happens to be. The expected value of the sample sum is the sample size times the population mean (the average of the numbers in the box). The standard error of the sample sum is the square root of the sample size, times the standard deviation of the numbers in the box. The expected value of the sample mean is the population mean, and the SE of the sample mean is the SD of the population divided by the square root of the sample size. When a sample is drawn from the box without replacement, both SEs are multiplied by the finite population correction $\sqrt{(N - n)/(N - 1)}$, where $N$ is the number of tickets in the box.

The **Curve** menu superposes a curve on the histogram of sample values. Two boxes, **Area from** and **to**, highlight part of the histogram and compare the area of that part (the fraction of the sample values in the range) with the area of the same part under the curve. For large sample sizes, the areas should become close as you take more and more samples of that fixed size.

To replace the contents of the box, type the numbers you want, separated by commas or spaces, then leave the box (press Tab or click elsewhere). The blue histogram then shows the new population.

Press **Take Sample** a few times with a sample size of 1. You will see a histogram of sample values emerge in green. As you take more and more samples, the green histogram should get closer and closer to the blue one: the sample mean of a random sample of size one has the same distribution as the population. Set **Take samples** to 100 and press **Take Sample** a few times. The green and blue histograms should match pretty well.

Now set **Take samples** back to 1 and the sample size to 50. This clears the green histogram. Every time you press **Take Sample** now, you are computing the sample mean of a random sample of size 50 from the population in the box. The green histogram that evolves as you take more and more samples will be concentrated nearer the population mean than the blue histogram is, and the values of the sample mean are more finely divided than the values in the population. Set **Take samples** to 100 and press **Take Sample** a few more times. The mean of the green histogram will tend to be closer and closer to the mean of the population. The spread of the histogram, measured by its SD, will be about the SD of the population divided by the square root of 50 (about 7). Choose **Normal Curve**: the green histogram should follow the normal curve pretty well. You can compare areas under the histogram with the corresponding areas under the normal curve with **Area from** and **to**.

Now set the sample size to 200 and **Take samples** to 1. The green histogram clears again. Take a few samples of size 200. The values of the sample mean will be even more finely divided than before, and will tend to be even closer to the population mean. Set **Take samples** to a large value, and press **Take Sample** a few times. The green histogram should follow the normal curve very well. It should balance quite close to the population mean, and its width should be about the SD of the population divided by about 14 (the square root of 200).

The histogram of values of the chi-squared statistic also is approximated better and better by a normal curve as the sample size increases, if the number of categories is not too small. It is approximated even better by the chi-squared curve with $k - 1$ degrees of freedom, where $k$ is the number of categories.

The histogram of values of S{sup}`2` also is approximated better and better by the normal curve as the sample size increases, but the transformation to standard units depends on the population in a complicated way, unless the population has a normal distribution. If it does, for moderate sample sizes, the chi-squared curve gives a better approximation than the normal curve. The chi-squared curve needs to be scaled, in much the same way as the normal approximation depends on transforming to standard units: it is the distribution of $(n - 1) S^2 / \sigma^2$ that is approximated by the chi-squared curve with $n - 1$ degrees of freedom, where $\sigma$ is the standard deviation of the normal population. The widget draws the chi-squared curve on the scale of S{sup}`2`.

Likewise, for a normal population the sample t statistic follows Student's t curve with $n - 1$ degrees of freedom; choose **Student t Curve** to compare. For other populations it does so only approximately, better as the sample size grows.

## Using the controls

**Distribution of** chooses the statistic, and **Sample from** the population. **Sample size** sets how large each sample is (at most 500, or the number of tickets in the box when sampling without replacement), and **Take samples** how many samples of that size each press of **Take Sample** draws, up to 10,000 samples in all. Changing the sample size, the population, or whether to sample with replacement clears the history of sample values: you cannot mix them in the same plot. Changing the number of bins, the curve, or the number of samples to take does not clear it, nor does switching among the sample sum, mean, t and S{sup}`2`, which are computed from the same samples. (Switching to or from the chi-squared statistic clears it, because its samples are counts of categories.) When you switch between the sample sum and the sample mean, the **Area from** and **to** limits are converted to the equivalent range.

The panel above the histogram shows the average and SD of the box (or, for chi-squared, the number of categories), the expected value and SE of the statistic, its degrees of freedom where they apply, the mean and SD of the sample values, the number of samples, and the highlighted areas.

## A box, without replacement

```{anywidget} ../../widgets/sampling-dist/dist/widget.mjs
{
  "statistic": "sum",
  "box": "1 2 3 4 5 6 7 8 9 10",
  "replace": false,
  "replace_control": true,
  "sample_size": 6,
  "samples_per_click": 50,
  "curve": "normal",
  "bins": 40,
  "seed": 3
}
```

## The sample t statistic

```{anywidget} ../../widgets/sampling-dist/dist/widget.mjs
{
  "statistic": "t",
  "population": "normal",
  "sample_size": 5,
  "samples_per_click": 100,
  "curve": "t",
  "bins": 60,
  "seed": 8
}
```

## Settings

Each setting can be given under its own name or under the name the original SticiGui used, so a textbook page's
`new Stici_SampleDist('id', {...})` call can pass its parameters unchanged. Values take the original's spellings
too, such as `"s-squared"` and `"chi-squared"`, and a list can be a string like `"sum mean"`. Numbers may be given
as strings.

| Setting | Original name | Values | Default |
|---|---|---|---|
| `statistic` | `startWith` (or `startsWith`) | `"sum"`, `"mean"`, `"t"`, `"variance"` (S{sup}`2`), `"chi_square"` | `"sum"` |
| `population` | | `"box"`, `"uniform"` (on 0 to 1), `"normal"` (mean 0, SD 1) | `"box"` |
| `box` | `boxContents` | tickets (or, for chi-squared, category probabilities), as a list or a comma- or space-separated string | `"0,1,2,3,4"` |
| `replace` | `replace` | sample from the box with replacement | `true` |
| `sample_size` | `sampleSize` | size of each sample | 5 |
| `samples_per_click` | `samplesToTake` | samples drawn by each press of **Take Sample** | 1 |
| `bins` | `bins` | number of bins, at most 100; approximate for the sum or mean of draws from a box (see below) | 100 |
| `curve` | | `"none"`, `"normal"`, `"t"`, `"chi_squared"` | `"none"` |
| | `showCurve` | `true` shows the curve that suits the statistic: normal for the sum and mean, Student t for t, chi-squared for S{sup}`2` and chi-squared | `false` |
| `show_population` | `showBoxHist` (or `showPopHist`) | draw the population histogram | `true` |
| `lo`, `hi` | `hiLiteLo`, `hiLiteHi` | the range to highlight | none |
| `statistics` | `variables` | `"all"`, or the statistics to offer | `"all"` |
| `sources` | `sources` | `"all"`, or the populations to offer | `"all"` |
| `curves` | `curves` | `"all"`, or the curves to offer; if it leaves out `"none"`, the first one offered is shown | `"all"` |
| `statistic_control` | `toggleVar` | show the **Distribution of** menu | `true` |
| `replace_control` | `replaceControl` | let the reader change `replace` | `false` |
| `population_control` | `boxHistControl` | show the button that hides the population histogram | `false` |
| `edit_box` | `boxEditable` | let the reader edit the box | `true` |
| `bin_controls` | `binControls` | show the **Bins** box | `true` |
| `curve_controls` | `curveControls` | show the **Curve** menu | `true` |
| `stat_labels` | `statLabels` | show the mean and SD of the sample values | `true` |
| `title` | | a heading above the widget | none |
| `seed` | | seed for the random number generator | 42 |

The settings `population_type`, `population_values` and `with_replacement` are accepted as other names for
`population`, `box` and `replace`. As in the original, `boxContents` may also be `"Normal"` or `"Uniform"` to choose
that population. Two textbook pages pass `toggleMean`, which the original never read; it is ignored here too.
