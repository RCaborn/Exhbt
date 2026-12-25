# Predicting which hire bikes will be out of action next week

Data Science MSc, applied project. Draft 3 (final)

## 1. Problem

The hire scheme sends a van round to check bikes. The van can't check all of them, so the question is which ones to look at first. For each record I have the bike's last few weeks of use (trips, hills, days since service, complaints on the app) and whether it was out of action at any point in the following seven days. There are 1,500 records from 1,157 bikes. 174 of the records (11.6%) were followed by a breakdown.

I compared four models: logistic regression, a single decision tree, a random forest and a boosted tree model. The logistic regression was meant to be the thing the others beat.

## 2. Set-up

I used five-fold cross-validation with 300 records in each fold. Each model was trained on four folds and scored on the fifth, and I rotated until every record had been predicted once by a model that hadn't seen it. Inputs were scaled inside the fold. The forest and the boosted model were tuned with a small grid search. The logistic regression used the library's default settings, so if anything the comparison is tilted against it.

**Why not accuracy.** I started with accuracy because it is what we used in the first year. The logistic regression gets 89.1% and the boosted model gets 88.9%. That sounds good until you notice that a "model" that says every bike is fine gets 88.4%, because most bikes are fine. With the usual cut-off of 0.5 the logistic regression flags only 13 records and catches 12 of the 174 breakdowns. So accuracy is in the file but I don't rely on it. The main score is ROC AUC: the chance that a bike that broke down was given a higher risk than one that didn't. 0.5 is guessing and 1 is perfect.

## 3. Results

Table 3: ROC AUC by fold

fold log_reg tree forest boosted
1 0.775 0.764 0.797 0.838
2 0.786 0.667 0.740 0.808
3 0.781 0.688 0.785 0.796
4 0.796 0.698 0.775 0.760
5 0.828 0.683 0.814 0.819
mean 0.793 0.700 0.782 0.804
s.d. 0.021 0.037 0.028 0.029

9

The single tree is clearly the weakest and it is the least steady. The boosted model has the highest mean, 0.804, against 0.793 for the logistic regression. That is a gap of 0.011, and the scores for either model move around by roughly two to three times that from one fold to the next (s.d. 0.029 and 0.021). The boosted model won folds 1, 2 and 3 and the logistic regression won folds 4 and 5. I don't think I can say that one is better than the other. The plain model does as well as the complicated one on this data, within the spread of the folds, and I'd treat that as the finding of the project even though it is not the one I set out to get.

It costs less too. One fit of the logistic regression took 0.4 s on my laptop and one fit of the boosted model took 88 seconds, tuning not included.

Figure 4. AUC in each fold for the four models, with means

## 4. What it would mean for the van

Suppose the van can check one record in ten, so 150 of the 1,500. I ranked the out-of-fold predictions and took the top 150 for each model:

- logistic regression: 67 of the 174 breakdowns are in the 150
- boosted: 68
- forest: 63 or 64, since 4 records tie for the last place

Picking 150 at random would find about 17. So the van does find a lot more with a model than without, and it hardly matters which of the two leading models it uses. One extra bike isn't a reason to run something nobody at the depot can explain. I left the single tree off this list because it only gives six different risk values and more than 100 records tie at the cut.

It is also worth saying the other half: 67 found means 107 missed. This is a way of ordering the queue. It can't tell you a bike is safe.

## 5. Things I'm not sure about

Some bikes appear more than once, and I split by record and not by bike, so the same bike can be in the training folds and the test fold. That could flatter all four models. The forest and boosted models might gain more from it because they can memorise a bike, but I haven't checked.

Five folds is few for judging a small gap. The folds share training data, so their spread isn't a proper standard error, and I didn't run a significance test for that reason. More data might let the boosted model pull ahead. All the records are from one city and one autumn.

The risk scores also need a calibration check before anyone reads 0.2 as "one in five".
