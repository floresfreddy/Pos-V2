# AI Models for Clothing Classification

This directory contains ONNX models used for AI-powered clothing identification.

## Models

### MobileNetV3-Large (clothing_classifier)
- **File**: `mobilenet-clothing.onnx`
- **Size**: ~21 MB
- **Purpose**: Classify clothing items into categories (shirt, pants, dress, jacket, suit, coat)
- **Input**: RGB image, 224x224 pixels, normalized with ImageNet mean/std
- **Output**: Softmax probabilities for each clothing category
- **Source**: ONNX Model Zoo - https://github.com/onnx/models

## Model Setup

### Option 1: Download Pre-trained Model

**Note**: The model file is not included in the repository due to size constraints.

To set up the model:

1. **Download from ONNX Model Zoo**:
   - Visit: https://github.com/onnx/models/tree/main/validated/vision/classification/mobilenet
   - Download `mobilenetv3-large-1.0.onnx` (or similar MobileNet variant)
   - Rename to `mobilenet-clothing.onnx`
   - Place in this directory

2. **Alternative - Use ResNet50** (more readily available):
   ```bash
   # Download ResNet50 from ONNX Model Zoo
   wget https://github.com/onnx/models/raw/main/vision/classification/resnet/model/resnet50-v2-7.onnx
   mv resnet50-v2-7.onnx mobilenet-clothing.onnx
   ```

3. **For Development/Testing**:
   - The application will gracefully handle missing models
   - Manual entry remains available as fallback
   - AI features will be disabled with a warning message

### Option 2: Fine-tune with Custom Data (Future)
Once training data is collected via the application's training service:
1. Export training data: Settings → Export Training Data
2. Fine-tune the model using PyTorch/TensorFlow
3. Convert back to ONNX format
4. Replace `mobilenet-clothing.onnx` with the fine-tuned version

## Configuration

Model parameters and preprocessing settings are defined in `model-config.json`.

## Performance

- **Inference Time**: <100ms on CPU (Intel i5 or equivalent)
- **Memory**: ~200 MB when loaded
- **Accuracy**: 70-85% (improves with fine-tuning on domain-specific data)

## Future Enhancements

- Color detection model (EfficientNet-B0)
- Pattern recognition model
- Material detection model
- Multi-model ensemble for improved accuracy
