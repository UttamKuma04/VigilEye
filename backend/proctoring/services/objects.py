from ultralytics import YOLO

CLASSES = {0: "person", 67: "cell phone", 73: "book"}


class ObjectService:
    def __init__(self, model_path, conf):
        self.model = YOLO(str(model_path))
        self.conf = conf

    def detect(self, bgr):
        r = self.model.predict(
            bgr, imgsz=640, conf=self.conf, classes=list(CLASSES), verbose=False
        )[0]
        counts = {"person": 0, "cell phone": 0, "book": 0}
        best = {}
        for cls, score in zip(r.boxes.cls.tolist(), r.boxes.conf.tolist()):
            name = CLASSES[int(cls)]
            counts[name] += 1
            best[name] = max(best.get(name, 0), score)
        return counts, best
