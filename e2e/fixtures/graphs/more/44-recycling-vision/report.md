# Brightness augmentation for sorting recycling in poor light

MSc Computer Vision, individual coursework (30%)

## Abstract

Image classifiers trained on tidy, well lit photographs often fail in the places they are meant to be used. I fine-tuned a small pretrained convolutional network to sort five kinds of household recycling, once with standard augmentation (model A) and once with random brightness and contrast changes added (model B). On 620 test images, overall accuracy rose from 79.5% to 82.7%. Nearly all of that gain came from images taken in dim light. Glass remains the weakest class in dim images and is usually mistaken for plastic.

## 1. Introduction

The application I had in mind is a camera inside a bin lid, where the light depends on the time of day and on who is standing in the way. Collecting a large dataset in bins is slow, smelly work. Changing the brightness of photographs you already have costs nothing, so it is worth knowing how far it gets you.

The question is: does brightness and contrast augmentation improve accuracy on dim images, and does it cost anything on bright ones?

## 2. Data

I photographed items in my flat and two neighbours' flats with a phone. The classes are can, card, glass, paper and plastic. Training used 1,850 images, nearly all in normal room light. The test set has 620 images of items which do not appear in training, in three lighting conditions: bright (next to a window, 210 images), normal room light (210) and dim (curtains closed, lamp off, 200). Each condition has equal numbers per class.

I should mention that in the first version of the split, some of the same bottles were in training and test from different angles. The results looked wonderful. I fixed that and everything here is from the rerun.

## 3. Method

Both models start from the same pretrained weights, with the last block and a new five-way output layer trained for 12 epochs. Batch size, learning rate schedule and random seed were identical. Model A used horizontal flips and random crops. Model B used the same plus random scaling of brightness between 0.3 and 1.3 and contrast between 0.6 and 1.2.

Accuracy is top-1. No threshold on confidence was used.

## 4. Results

Table 1: accuracy by lighting condition

            A      B
bright    88.1%  89.5%
normal    89.5%  89.0%
dim       60.0%  69.0%
all       79.5%  82.7%

Model A gets 120 of the 200 dim images right and Model B gets 138, a gain of 9.0 percentage points. In bright light B is ahead by three images and in normal light it is behind by one, which I would treat as no change. So augmentation closed around a third of the gap between normal and dim images and left about 20 points still open.

Per class, the dim images improved for card (23 to 29 correct out of 40), paper (25 to 31) and cans (24 to 28). Plastic went from 27 to 28 and glass from 21 to 22, so there's nothing to report for those two.

Fig. 3 Confusion matrix for model B, dim images only (rows = true class)

The confusion matrix shows why. In dim light model B called 16 of the 40 glass items plastic. That is only 6 fewer than it got right. Model A made the same mistake 15 times. The next largest confusion is card predicted as paper, 8 times.

7

Confidence is not much help in catching these errors. For dim images, model B's mean confidence was 0.79 when it was correct and 0.58 when it was wrong. The averages differ, but 10 of the 62 wrong answers still had a confidence above 0.7, and I did not calibrate either model.

## 5. Discussion

The pattern is what you would expect if the problem for card, paper and cans was mainly exposure. Making a normal photo darker gives something fairly close to a dim photo of the same object, and the model learns to cope. Glass and clear plastic are different. A person tells them apart from highlights and the way that edges bend the background, and those cues are lost in sensor noise when it is dark. Scaling pixel values does not put noise in or take highlights out, so model B never saw a good imitation of the hard case.

Two things limit what can be claimed. First, each model was trained once. A second seed could easily move a figure by a couple of points, so the 9 point gain in the dim is believable but the exact size isn't. Second, "dim" here means one flat with the curtains shut. I have not tested inside a bin, and items in my test set were clean and mostly not crushed.

I would next try adding simulated sensor noise together with the brightness change, and collecting perhaps 200 real dim photographs of glass and plastic only, since that is where the errors are. A cheap light in the bin lid would probably beat both.

## 6. Conclusion

Brightness and contrast augmentation raised accuracy on dim images from 60.0% to 69.0% at no visible cost in better light. It did not help to separate glass from plastic, and dim images are still a long way behind.

Code and predictions: evaluate.ipynb, test_predictions.csv
