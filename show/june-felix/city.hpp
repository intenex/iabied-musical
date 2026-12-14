#pragma once
#include "craft.hpp"

namespace jf {
// A miniature district in forced perspective. Each successive block
// recedes and the windows shrink. Each row is a different neighbourhood,
// from the dark roofs at the sill to the offices on the river.
struct Skyline : Craft {
    using Craft::Craft;
    Dice rd{5217281};
    void pane(V o,P size,Paint light,float blind,float split){
        g.patch(1,1,[&](float u,float v){
            return Vertex(o+V{(u-.5f)*size.x,-v*size.y,0},light,Q{u,v,blind,split},Z);
        });
    }
    void roofs(float w,float d,Paint brick){
        float h=d*.0134f;
        float thickness=d*.0024f;
        box({0,-thickness*.5f,-w*.38f},{w*1.023f,thickness,w*.79f},0,brick.tint(1.19f));
        if(rd()>.4f){
            float x=rd.sym()*w*.296f;
            box({x,h*.291f,-w*.449f},{w*.291f,h*.61f,w*.24f},0,brick.tint(.72));
            for(int k=0;k<3;k++){
                float a=x+w*(-.11f+.109f*k);
                box({a,h*.421f,-w*.307f},{w*.046f,h*.38f,w*.046f},0,brick);
            }
        }
        if(rd()>.83f){
            float x=rd.sym()*.294f*w,z=-w*.31f;
            float r=std::min(w*.119f,h*.923f);
            for(float s:{-1.f,1.f})
                g.rod({x+s*r*.89f,0,z},{x+s*r*.59f,h,z},.071f*r,brick,5);
            spin({x,.91f*h,z},{{0,0},{r,0},{r,1.74f*r},{1.09f*r,1.76f*r},{0,2.3f*r}},brick,10);
        }
        if(rd()>.72f){
            float x=rd.sym()*.4f*w,z=-w*.27f;
            float height=h*rd.range(1.58f,4.72f);
            g.rod({x,0,z},{x,height,z},d*.00068f,brick,6);
            g.oval({x,height,z},vec(d*.00185f),Paint(0xff4a37,NEIGHBOUR,11),8,5);
            for(float s:{-1.f,1.f})
                g.rod({x+s*h*.81f,0,z},{x,.69f*height,z},d*.00019f,brick,4);
        }
    }
    // Secondary roof silhouettes and balconies on the nearer apartments.
    // Use a separate sequence so changing a railing never relocates a
    // building, a window light, or the gap under June's star.
    void detail(float w,float d,int row,Paint wall,float pitch,bool office){
        if(row>1||w<.085f*d)return;
        Dice local{rd.state+1256};
        auto fascia=wall.tint(.76f);
        float b=pitch;
        box({0,-.19f*b,10},{w*1.012f,.059f*b,31},0,fascia);
        if(local()>.39f){
            float x=w*local.range(-.31f,.24f);
            float r=local.range(.33f,.58f)*b;
            box({x,r*.26f,-.19f*w},{1.76f*r,.52f*r,r},0,fascia);
            for(int i=0;i<3;i++)
                box({x,.08f*r+i*.14f*r,-.19f*w+.52f*r},{1.52f*r,.069f*r,.046f*r},0,wall.tint(.54f));
        }
        if(office||local()<.433f)return;
        float x=(local()>.5f?1:-1)*.241f*w;
        float width=w*.345f;
        for(int j=1;j<11;j++){
            float y=-(j+.87f)*b;
            box({x,y,b*.153f},{width,b*.084f,.37f*b},0,wall.tint(1.45f));
            box({x,y+.328f*b,b*.335f},{width,b*.039f,b*.031f},0,fascia);
            for(int k=0;k<5;k++){
                float a=x+(.25f*k-.5f)*(width-.025f*b);
                box({a,y+.177f*b,b*.335f},{.027f*b,b*.312f,.021f*b},0,fascia);
            }
            if(local()>.76f)
                box({x+.291f*width,y+.195f*b,b*.18f},{b*.24f,b*.38f,b*.21f},0,wall.tint(.46f));
        }
    }
    void facade(float w,float d,int row){
        auto brick=Paint(mix(rgb(0x172447),rgb(0x425982),rd()),BLOCK);
        float bay=rd.range(.0147f,.0209f)*d*(1.f-row*.138f);
        int nx=std::max(3,int(w/bay));
        float width=w/(nx+.53f);
        float storey=width*rd.range(.94f,1.53f);
        float glass=rd.range(.39f,.73f),height=rd.range(.39f,.646f);
        float lightOn=rd.range(.18f,.51f);
        float divide=rd()<.52f?.49f:2;
        bool loft=rd()<.27f;
        float heightMM=.56f*d+2131;
        box({0,-.5f*heightMM,-.38f*w},{w,heightMM,.76f*w},0,brick);
        roofs(w,d,brick);
        detail(w,d,row,brick,storey,loft);
        for(int j=0;j<19;j++){
            float y=-(j+.485f)*storey;
            bool awake=loft&&rd()>.68f;
            if(loft||j%5==0){
                box({0,y+.44f*storey,0},{w,storey*(loft?.092f:.046f),14},0,brick.tint(.73));
            }
            for(int i=0;i<nx;i++){
                float x=width*(i-.5f*(nx-1));
                if(i%4==0&&j==0&&!loft){
                    box({x-width*.47f,y-8*storey,0},{width*.062f,16.06f*storey,11},0,brick.tint(1.28f));
                }
                bool on=rd()<(awake?.81f:lightOn*(loft?.59f:1.f));
                float color=rd();
                unsigned tint=awake?0xb2ddff:color<.17f?0x96cfff:color<.22f?0xff7946:
                              color<.57f?0xffbc68:color<.91f?0xffda90:0xffecd2;
                float size=loft?.923f:glass;
                float power=rd.range(.44f,1.46f);
                float watt=on?std::min(12.f,power*power*3.46f):0;
                Paint room(tint,NEIGHBOUR,watt);
                float blind=rd()<.24f?rd.range(.09f,.681f):0;
                pane({x,y,8},{width*size,height*storey},room,blind,divide);
            }
        }
    }
    void east(){
        // The back window looks over another street. Give the two
        // facades different widths and spacing so that the light pattern
        // does not repeat when we reverse away from the kitchen.
        Scope corner(g,Frame{{2300,0,2024}}.turn(Y,-pi*.5f));
        box({54700,500,-35500},{119000,46500,150},0,Paint(0x253e75,SKY));
        for(int i=0;i<3;i++){
            float d=7130.f+i*9650.f;
            float x=453.f;
            while(x<2.85f*d){
                float t=x/d;
                float scale=1+.44f*t;
                float w=rd.range(.146f,.293f)*d*scale;
                float z=rd.range(.98f,1.09f)*d;
                float rise=rd.range(-.073f,.077f)+.049f*i-.012f;
                V p={x+w*.5f,1178+rise*d*scale,-z};
                Scope local(g,Frame{p}.turn(Y,-.72f*atanf(.24f+t)+rd.range(-.26f,.284f)));
                facade(w,d*scale,i);
                x+=w+rd.range(.004f,.072f)*d;
            }
        }
        // A row of walk-ups catches the oblique sightline past the
        // paper, under the transom of the smaller sash.
        rd.state=2128197;
        for(int i=0;i<3;i++){
            float z=6310.f+944*i;
            float x=(z+2260)*(.87f+.51f*i)-1740;
            Scope s(g,Frame{{x,1502.f+425*i,-z}}.turn(Y,-.47f-.266f*i));
            facade(1570.f+240*i,9393.f+1510*i,0);
        }
    }
    void build(){
        box({0,500,-42400},{144000,39500,180},0,Paint(0x315294,SKY));
        for(int i=0;i<4;i++){
            float d=8100+i*8070;
            float distance=d+2189;
            float x=-distance*1.51f;
            while(x<distance*1.38f){
                float w=rd.range(.076f,.184f)*distance;
                float z=rd.range(.958f,1.061f)*d;
                float rise=-.126f+i*.046f+rd.range(-.071f,.074f);
                if(i==2&&rd()>.8f)rise+=.067f;
                // Clear a small dip in the skyline below June's star.
                if(fabsf((x+.5f*w)/d+.11f)<.115f)rise=std::min(.013f,rise);
                float y=1483+d*rise;
                Scope local(g,Frame{{x+.5f*w,y,-z}}.turn(Y,rd.range(-.246f,.291f)));
                facade(w,d,i);
                x+=w+rd.range(.006f,.061f)*d;
            }
        }
        // Two groups of taller buildings, on either side of June as
        // seen past the offer. Their windows are individual lights so
        // foreground motion can occlude them behind the mullions.
        auto highrise=[&](float heading,float slope,float width,float depth,float yaw,int row){
            V crown={heading*depth,1340+slope*depth,-depth};
            Scope local(g,Frame{crown}.turn(Y,yaw));
            facade(width*depth,depth,row);
        };
        rd.state=894711;
        highrise(-.513f,.178f,.082f,20410,.23f,1);
        highrise(-.567f,.124f,.114f,26141,-.284f,2);
        highrise(-.454f,.094f,.111f,15829,.487f,1);
        highrise(-.292f,.147f,.085f,21512,.73f,2);
        highrise(-.331f,.091f,.079f,13862,.02f,0);
        rd.state=305801;
        east();
    }
};
} // namespace jf
