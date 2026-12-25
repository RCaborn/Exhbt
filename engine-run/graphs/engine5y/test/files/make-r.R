# R's own files: Rscript test/files/make-r.R
d <- dirname(sub("--file=", "", grep("--file=", commandArgs(), value = TRUE)))
at <- function(n) file.path(d, n)
set.seed(3)
plots <- data.frame(
  plot = 1:24,
  treatment = factor(rep(c("None", "Compost", "Liquid feed"), 8), levels = c("None", "Compost", "Liquid feed")),
  ready = factor(rep(c("Agree", "Disagree", "Neither", "Agree"), 6), levels = c("Disagree", "Neither", "Agree"), ordered = TRUE),
  height = round(rnorm(24, 30, 4), 1), sown = as.Date("2024-03-01") + 0:23, flowered = rep(c(TRUE, FALSE, NA), 8),
  site = rep(c("Mill Lane", "Caf\u00e9 garden"), 12), stringsAsFactors = FALSE)
plots$height[5] <- NA
seen <- as.POSIXct("2024-05-01 09:30:00", tz = "UTC") + (0:23) * 3600; plots$seen <- seen
saveRDS(plots, at("plots.rds")); saveRDS(plots, at("plots-v2.rds"), version = 2); saveRDS(plots, at("plots-plain.rds"), compress = FALSE)
saveRDS(plots, at("plots-bz.rds"), compress = "bzip2"); saveRDS(plots, at("plots-xz.rds"), compress = "xz")
saveRDS(tibble::as_tibble(plots), at("tibble.rds"))
cars <- head(mtcars, 10)[, 1:4]
yield <- function(x, n = 2) { s <- 0; for (i in seq_len(n)) s <- s + mean(x) / i; if (s > 3) s else -s }
yield <- compiler::cmpfun(yield)
model <- lm(height ~ treatment, plots)
counts <- table(plots$site, plots$treatment)
odds <- list(first = data.frame(a = 1:3, b = c(2.5, 3.5, 4.5)), note = "a list")
likert <- data.frame(q1 = structure(c(1, 2, 2, 5, 4, 4), label = "I feel ready", labels = c("Strongly disagree" = 1, Disagree = 2, Neither = 3, Agree = 4, "Strongly agree" = 5), class = c("haven_labelled", "vctrs_vctr", "double")))
number <- 7
save(yield, model, cars, counts, odds, likert, number, plots, file = at("work.RData"))
save(cars, file = at("one-v2.RData"), version = 2)
saveRDS(data.frame(at = as.POSIXct(c("2024-07-01 09:30:00", "2024-12-01 09:30:00"), tz = "Europe/London"), n = 1:2), at("london.rds"))
saveRDS(1:10, at("numbers.rds"))
