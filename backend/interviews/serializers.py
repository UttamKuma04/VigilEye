from rest_framework import serializers

from . import bank
from .models import Interview, InterviewItem, InterviewMessage


class StartSerializer(serializers.Serializer):
    kind = serializers.ChoiceField(choices=Interview.Kind.choices)
    difficulty = serializers.ChoiceField(choices=Interview.Difficulty.choices)
    topics = serializers.MultipleChoiceField(
        choices=list(bank.TOPIC_LABELS.items()), required=False, default=list
    )
    count = serializers.IntegerField(min_value=1, max_value=10, default=5)
    job_title = serializers.CharField(max_length=120, allow_blank=True, default="")
    company = serializers.CharField(max_length=120, allow_blank=True, default="")
    job_description = serializers.CharField(max_length=10_000, allow_blank=True, default="")

    def validate(self, attrs):
        attrs["topics"] = sorted(attrs["topics"])
        if not bank.find(attrs["kind"], attrs["difficulty"], attrs["topics"]):
            raise serializers.ValidationError("No questions match that selection.")
        return attrs


class AnswerSerializer(serializers.Serializer):
    text = serializers.CharField(max_length=10_000, allow_blank=True, default="")
    workspace = serializers.JSONField(required=False, allow_null=True, default=None)
    by_voice = serializers.BooleanField(default=False)
    last_message_id = serializers.IntegerField()


class MessageSerializer(serializers.ModelSerializer):
    class Meta:
        model = InterviewMessage
        fields = ["id", "item", "role", "kind", "text", "has_workspace", "by_voice", "created_at"]


class ItemSerializer(serializers.ModelSerializer):
    topic_label = serializers.SerializerMethodField()
    starter_code = serializers.SerializerMethodField()
    language = serializers.SerializerMethodField()
    runnable = serializers.SerializerMethodField()

    class Meta:
        model = InterviewItem
        fields = [
            "id",
            "order",
            "topic_label",
            "question",
            "status",
            "starter_code",
            "language",
            "runnable",
            "workspace",
        ]

    def get_topic_label(self, obj):
        return bank.topic_label(obj.topic)

    def get_starter_code(self, obj):
        return obj.brief.get("starter_code", "")

    def get_language(self, obj):
        return obj.brief.get("language", "other")

    def get_runnable(self, obj):
        return bool(obj.brief.get("runnable")) and obj.brief.get("language") == "python"


class InterviewSummarySerializer(serializers.ModelSerializer):
    question_count = serializers.IntegerField(read_only=True)
    has_report = serializers.SerializerMethodField()

    class Meta:
        model = Interview
        fields = [
            "id",
            "kind",
            "difficulty",
            "job_title",
            "company",
            "status",
            "score",
            "has_report",
            "question_count",
            "started_at",
            "ended_at",
        ]

    def get_has_report(self, obj):
        return obj.report is not None


class InterviewSerializer(InterviewSummarySerializer):
    """The live room. Questions not asked yet are counted, never sent."""

    question_count = serializers.SerializerMethodField()
    items = serializers.SerializerMethodField()
    messages = MessageSerializer(many=True, read_only=True)

    class Meta(InterviewSummarySerializer.Meta):
        fields = InterviewSummarySerializer.Meta.fields + ["items", "messages"]

    item_serializer = ItemSerializer

    def get_question_count(self, obj):
        return obj.items.count()

    def get_items(self, obj):
        asked = obj.items.exclude(status=InterviewItem.Status.PENDING)
        return self.item_serializer(asked, many=True).data


class ReportItemSerializer(ItemSerializer):
    class Meta(ItemSerializer.Meta):
        fields = ItemSerializer.Meta.fields + ["evaluation"]


class ReportSerializer(InterviewSerializer):
    item_serializer = ReportItemSerializer

    class Meta(InterviewSerializer.Meta):
        fields = InterviewSerializer.Meta.fields + ["job_description", "report"]
